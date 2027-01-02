// swift-tools-version:6.3
import PackageDescription

// Test-only package, never linked into the ordinary Puzzall web or native targets.
let package = Package(
    name: "ClueLoopProof",
    dependencies: [
        .package(url: "https://github.com/Mohan-Pednekar-Studio/puzzlecore.git",
                 revision: "6606a37aefd73291ff9444aa09aa9e2abb184ae9"),
        .package(url: "https://github.com/swiftwasm/JavaScriptKit.git", exact: "0.65.0")
    ],
    targets: [
        .executableTarget(
            name: "ClueLoopProof",
            dependencies: [.product(name: "PuzzleMechanics", package: "puzzlecore"),
                           .product(name: "JavaScriptKit", package: "JavaScriptKit")],
            swiftSettings: [.enableExperimentalFeature("Extern"), .swiftLanguageMode(.v5)],
            plugins: [.plugin(name: "BridgeJS", package: "JavaScriptKit")]
        )
    ]
)
