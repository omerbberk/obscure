// Heykeli zeminden ayırır: ayir girdi.jpg cikti.png enFazla
import CoreImage
import Foundation
import Vision
let a = CommandLine.arguments, W = CGFloat(Double(a[3])!)
var im = CIImage(contentsOf: URL(fileURLWithPath: a[1]), options: [.applyOrientationProperty: true])!
let k = min(1, W / max(im.extent.width, im.extent.height))
im = im.transformed(by: .init(scaleX: k, y: k))
let is_ = VNGenerateForegroundInstanceMaskRequest(), h = VNImageRequestHandler(ciImage: im)
try h.perform([is_])
guard let s = is_.results?.first else { print("bulunamadı", a[1]); exit(1) }
let m = CIImage(cvPixelBuffer: try s.generateScaledMaskForImage(forInstances: s.allInstances, from: h))
let c = CIContext(), g = CGColorSpaceCreateDeviceGray()
try c.writePNGRepresentation(of: m, to: URL(fileURLWithPath: a[2]), format: .L8, colorSpace: g)
print(a[2], s.allInstances.count, Int(m.extent.width), Int(m.extent.height))
