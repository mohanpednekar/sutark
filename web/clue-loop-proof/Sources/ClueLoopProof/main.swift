import Foundation
import PuzzleMechanics
import JavaScriptKit

// The dedicated shared handler owns every rule, projection and replay decision.
@JS func clueLoopWireRequest(_ text: String) -> String {
    String(decoding: ClueLoopFenceWireV1.handle(Data(text.utf8)), as: UTF8.self)
}
