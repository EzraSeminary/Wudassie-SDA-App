import Foundation
import React
import UIKit

@objc(HymnImageExporter)
class HymnImageExporter: NSObject {
  private func imageData(from base64: String) throws -> Data {
    let cleaned = base64.components(separatedBy: "base64,").last ?? base64
    guard let data = Data(base64Encoded: cleaned) else {
      throw NSError(domain: "HymnImageExporter", code: 1, userInfo: [NSLocalizedDescriptionKey: "Invalid image data"])
    }
    return data
  }

  private func normalizedFileName(_ fileName: String) -> String {
    let allowed = CharacterSet.letters.union(.decimalDigits).union(CharacterSet(charactersIn: "._-"))
    let safe = String(fileName.unicodeScalars.map { allowed.contains($0) ? Character($0) : "-" })
    let ext = URL(fileURLWithPath: safe).pathExtension.lowercased()
    return ["png", "jpg", "jpeg", "webp", "gif"].contains(ext) ? safe : "\(safe).png"
  }

  private func exportDirectory() throws -> URL {
    let documents = try FileManager.default.url(
      for: .documentDirectory,
      in: .userDomainMask,
      appropriateFor: nil,
      create: true
    )
    let directory = documents.appendingPathComponent("Mezmur", isDirectory: true)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    return directory
  }

  private func saveImageToFiles(_ base64: String, fileName: String) throws -> URL {
    let data = try imageData(from: base64)
    let url = try exportDirectory().appendingPathComponent(normalizedFileName(fileName))
    try data.write(to: url, options: .atomic)
    return url
  }

  @objc(shareImage:fileName:resolver:rejecter:)
  func shareImage(_ base64: String, fileName: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    DispatchQueue.main.async {
      do {
        let data = try self.imageData(from: base64)
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(self.normalizedFileName(fileName))
        try data.write(to: url, options: .atomic)

        guard let root = RCTPresentedViewController() else {
          reject("share_failed", "Could not find a view controller for sharing.", nil)
          return
        }

        let activity = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let popover = activity.popoverPresentationController {
          popover.sourceView = root.view
          popover.sourceRect = CGRect(x: root.view.bounds.midX, y: root.view.bounds.midY, width: 1, height: 1)
        }
        root.present(activity, animated: true) {
          resolve(url.absoluteString)
        }
      } catch {
        reject("share_failed", error.localizedDescription, error)
      }
    }
  }

  @objc(saveImage:fileName:resolver:rejecter:)
  func saveImage(_ base64: String, fileName: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    do {
      let url = try saveImageToFiles(base64, fileName: fileName)
      resolve(url.path)
    } catch {
      reject("save_failed", error.localizedDescription, error)
    }
  }

  @objc(saveImages:resolver:rejecter:)
  func saveImages(_ images: [[String: String]], resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    do {
      for image in images {
        guard let base64 = image["base64"], let fileName = image["fileName"] else {
          throw NSError(domain: "HymnImageExporter", code: 2, userInfo: [NSLocalizedDescriptionKey: "Missing image data."])
        }
        _ = try saveImageToFiles(base64, fileName: fileName)
      }
      resolve("\(images.count) images saved to Files/Mezmur")
    } catch {
      reject("save_failed", error.localizedDescription, error)
    }
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}
