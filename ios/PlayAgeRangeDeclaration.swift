import Foundation
import DeclaredAgeRange
import UIKit
import NitroModules

class PlayAgeRangeDeclaration: HybridPlayAgeRangeDeclarationSpec {

  func isEligibleForAgeFeatures() throws -> Promise<Bool> {
    return Promise.async {
      guard #available(iOS 26.2, *) else { return false }
      return try await withDeadline(seconds: 10) {
        try await AgeRangeService.shared.isEligibleForAgeFeatures
      }
    }
  }

  func requestDeclaredAgeRange(
    firstThresholdAge: Double,
    secondThresholdAge: Double?,
    thirdThresholdAge: Double?
  ) throws -> Promise<DeclaredAgeRangeResult> {

    return Promise.async {
      // On iOS < 26.2 the API doesn't exist. Return a structured ineligible
      // result rather than throwing — the JS layer can tell "we can't ask"
      // from "we asked and got no answer" by looking at isEligible.
      guard #available(iOS 26.2, *) else {
        return DeclaredAgeRangeResult(
          isEligible: false,
          status: nil,
          parentControls: nil,
          lowerBound: nil,
          upperBound: nil,
          error: nil
        )
      }

      // NOTE: Deliberately no isEligibleForAgeFeatures pre-check here.
      // Callers who want that gate should call isEligibleForAgeFeatures()
      // first; this method always tries to present the sheet.

      guard let viewController = await Self.topViewController() else {
        throw NSError(
          domain: "PlayAgeRangeDeclaration", code: 2,
          userInfo: [NSLocalizedDescriptionKey: "Could not find top view controller to present UI"]
        )
      }

      let firstThreshold = Int(firstThresholdAge)
      let secondThreshold = secondThresholdAge.map { Int($0) }
      let thirdThreshold = thirdThresholdAge.map { Int($0) }

      let response: AgeRangeService.Response
      do {
        response = try await AgeRangeService.shared.requestAgeRange(
          ageGates: firstThreshold, secondThreshold, thirdThreshold,
          in: viewController
        )
      } catch let error as AgeRangeService.Error {
        return try await Self.result(for: error)
      }

      switch response {
      case .sharing(let declaration):
        let status: AppleAgeRangeDeclarationUserStatusValues
        if let declarationStatus = declaration.ageRangeDeclaration {
          status = AppleAgeRangeDeclarationUserStatusValues(
            fromString: String(describing: declarationStatus)
          ) ?? .unknown
        } else {
          status = .unknown
        }

        let controlsRawValue = declaration.activeParentalControls.rawValue

        return DeclaredAgeRangeResult(
          isEligible: true,
          status: status,
          parentControls: "\(controlsRawValue)",
          lowerBound: declaration.lowerBound.map { Double($0) },
          upperBound: declaration.upperBound.map { Double($0) },
          error: nil
        )

      case .declinedSharing:
        return DeclaredAgeRangeResult(
          isEligible: true,
          status: .declined,
          parentControls: nil,
          lowerBound: nil,
          upperBound: nil,
          error: nil
        )

      @unknown default:
        return DeclaredAgeRangeResult(
          isEligible: true,
          status: .unknown,
          parentControls: nil,
          lowerBound: nil,
          upperBound: nil,
          error: nil
        )
      }
    }
  }

  /// Turns the errors that describe the person or the network into a result.
  /// Anything else, such as invalidRequest, is a bug in the app and is rethrown.
  @available(iOS 26.2, *)
  private static func result(for error: AgeRangeService.Error) async throws -> DeclaredAgeRangeResult {
    // Matched by name because some of these cases need the iOS 27 SDK.
    let name = String(describing: error)
    switch name {
    case "declinedOnboarding":
      return DeclaredAgeRangeResult(
        isEligible: true, status: .declined, parentControls: nil,
        lowerBound: nil, upperBound: nil, error: nil
      )
    case "notAvailable", "invalidAccount":
      // Apple also throws notAvailable for some people who decline. Where an
      // age law applies, they must not look like someone it doesn't cover.
      let isRegulated = try? await withDeadline(seconds: 3) {
        try await AgeRangeService.shared.isEligibleForAgeFeatures
      }
      return DeclaredAgeRangeResult(
        isEligible: isRegulated ?? false, status: nil, parentControls: nil,
        lowerBound: nil, upperBound: nil, error: name
      )
    case "network":
      return DeclaredAgeRangeResult(
        isEligible: true, status: nil, parentControls: nil,
        lowerBound: nil, upperBound: nil, error: name
      )
    default:
      throw error
    }
  }

  func getRequiredRegulatoryFeatures() throws -> Promise<[AppleRegulatoryFeature]> {
    return Promise.async {
      // These symbols need the iOS 26.4 SDK, which ships with Swift 6.3.
      #if compiler(>=6.3)
      if #available(iOS 26.4, *) {
        let features = try await withDeadline(seconds: 10) {
          try await AgeRangeService.shared.requiredRegulatoryFeatures
        }
        return features.compactMap { AppleRegulatoryFeature(fromString: String(describing: $0)) }
      }
      #endif
      throw Self.unsupported("Regulatory features need iOS 26.4 and an app built with Xcode 26.4")
    }
  }

  func showSignificantUpdateAcknowledgment(updateDescription: String) throws -> Promise<Void> {
    return Promise.async {
      #if compiler(>=6.3)
      if #available(iOS 26.4, *) {
        guard let scene = await Self.activeWindowScene() else {
          throw NSError(
            domain: "PlayAgeRangeDeclaration", code: 2,
            userInfo: [NSLocalizedDescriptionKey: "Could not find a window scene to present UI"]
          )
        }
        try await AgeRangeService.shared.showSignificantUpdateAcknowledgment(
          in: scene, updateDescription: updateDescription
        )
        return
      }
      #endif
      throw Self.unsupported("The update acknowledgment needs iOS 26.4 and an app built with Xcode 26.4")
    }
  }

  private static func unsupported(_ message: String) -> NSError {
    NSError(
      domain: "PlayAgeRangeDeclaration", code: -1,
      userInfo: [NSLocalizedDescriptionKey: message]
    )
  }

  func setGooglePlayMockUser(config: PlayAgeSignalsMockConfig?) throws {
    // No-op on iOS — Google Play Age Signals API is Android-only
  }

  func setAmazonMockScenario(scenario: Double?) throws {
    // No-op on iOS — Amazon Appstore Age API is Android-only
  }

  func setSamsungMockScenario(scenario: Double?) throws {
    // No-op on iOS — Samsung Galaxy Store Age API is Android-only
  }

  func detectStore() -> AppStore {
    return .appleAppstore
  }

  func getAmazonUserAgeData() throws -> Promise<AmazonGetUserAgeDataResult> {
    return Promise<AmazonGetUserAgeDataResult>.rejected(
      withError: NSError(
        domain: "PlayAgeRangeDeclaration", code: -1,
        userInfo: [NSLocalizedDescriptionKey: "Amazon Appstore age signals are not available on iOS"]
      )
    )
  }

  func getSamsungAgeSignals() throws -> Promise<SamsungGetAgeSignalsResult> {
    return Promise<SamsungGetAgeSignalsResult>.rejected(
      withError: NSError(
        domain: "PlayAgeRangeDeclaration", code: -1,
        userInfo: [NSLocalizedDescriptionKey: "Samsung Galaxy Store age signals are not available on iOS"]
      )
    )
  }

  func getGooglePlayAgeSignals() throws -> Promise<PlayAgeSignalsResult> {
    return Promise<PlayAgeSignalsResult>.rejected(
      withError: NSError(
        domain: "PlayAgeRangeDeclaration", code: -1,
        userInfo: [NSLocalizedDescriptionKey: "Google Play age signals are not available on iOS"]
      )
    )
  }

  func isGooglePlayAgeSharingMandatory() throws -> Promise<Bool> {
    return Promise<Bool>.rejected(
      withError: Self.unsupported("Google Play age signals are not available on iOS")
    )
  }

  @MainActor
  private static func topViewController() -> UIViewController? {
    guard let root = UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .flatMap({ $0.windows })
      .first(where: { $0.isKeyWindow })?.rootViewController else {
      return nil
    }
    var top = root
    while let presented = top.presentedViewController {
      top = presented
    }
    return top
  }

  @MainActor
  private static func activeWindowScene() -> UIWindowScene? {
    topViewController()?.view.window?.windowScene
  }
}