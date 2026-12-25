// Cuts garments out of their photos with macOS's own subject lifting (Vision). Runs on this Mac: nothing is uploaded.
// Usage: swift scripts/lift-garments.swift <in-dir> <out-dir> [name ...]
import AppKit
import CoreImage
import Vision

let args = CommandLine.arguments
let (input, output) = (URL(fileURLWithPath: args[1]), URL(fileURLWithPath: args[2]))
let only = Set(args.dropFirst(3))
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
let context = CIContext()
let files = try FileManager.default.contentsOfDirectory(at: input, includingPropertiesForKeys: nil)
  .filter { $0.pathExtension == "png" && (only.isEmpty || only.contains($0.deletingPathExtension().lastPathComponent)) }
  .sorted { $0.path < $1.path }

for file in files {
  autoreleasepool {
    let name = file.deletingPathExtension().lastPathComponent
    let request = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(url: file)
    do {
      try handler.perform([request])
      guard let found = request.results?.first else { return print("NONE \(name)") }
      let mask = CIImage(cvPixelBuffer: try found.generateScaledMaskForImage(forInstances: found.allInstances, from: handler))
      try context.writePNGRepresentation(of: mask, to: output.appendingPathComponent("\(name).png"), format: .L8, colorSpace: CGColorSpace(name: CGColorSpace.linearGray)!)
    } catch { print("FAIL \(name): \(error.localizedDescription)") }
  }
}
print("done \(files.count)")
