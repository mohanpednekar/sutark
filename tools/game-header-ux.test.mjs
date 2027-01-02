import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('game header preserves full-sized visible rules and restart controls with accessibility text',()=>{
  const src=read('ios/Puzzall/Views/Game/GameView.swift');
  const header=src.split('private func header(_ session: GameSession)')[1].split('private func leagueStartCard')[0];
  const tool=src.split('struct HeaderTool: View')[1].split('private struct CheckOfferAlert')[0];
  assert.match(header,/AnyLayout\(VStackLayout\(alignment: \.leading, spacing: 8\)\)/);
  assert.match(header,/\.lineLimit\(typeSize\.isAccessibilitySize \? nil : 1\)/);
  assert.match(header,/\.accessibilityIdentifier\("game-rules"\)/);
  assert.match(header,/if model\.canRestart \{[\s\S]*?\.accessibilityIdentifier\("game-tool-restart"\)/);
  assert.match(tool,/\.frame\(width: 44, height: 44\)\s*\.contentShape\(Rectangle\(\)\)/);
});

test('Explore site row uses full-size ordinary controls and horizontal fallback',()=>{
  const src=read('ios/Puzzall/Views/Expedition/ExpeditionView.swift').split('private struct PlanetPanel: View')[1];
  assert.match(src,/if sites\.count <= 5 && !typeSize\.isAccessibilitySize \{\s*ViewThatFits\(in: \.horizontal\)/);
  const scrolling=src.split('private var scrollingSites: some View')[1].split('private func site(')[0];
  assert.match(scrolling,/ScrollViewReader[\s\S]*?ScrollView\(\.horizontal\)/);
  assert.match(scrolling,/\}\s*\.fixedSize\(horizontal: false, vertical: true\)\s*\}\s*\/\/[\s\S]*?\.fixedSize\(horizontal: false, vertical: true\)\s*\.accessibilityIdentifier\("expedition-sites-scroll"\)/);
  assert.doesNotMatch(scrolling,/\.frame\(height:/);
  const native=read('ios/PuzzallUITests/ExpeditionUITests.swift');
  assert.match(native,/func testAccessibilitySiteStripKeepsTheExploreMapUsable\(\)/);
  assert.match(native,/XCTAssertLessThanOrEqual\(strip\.frame\.height, first\.frame\.height \+ 16/);
  assert.match(native,/XCTAssertGreaterThanOrEqual\(map\.frame\.height, 44/);
  assert.match(native,/XCTAssertTrue\(map\.isHittable\)/);
  assert.match(src,/\.frame\(minWidth: 44, maxWidth: \.infinity, minHeight: 44\)\s*\.contentShape\(Rectangle\(\)\)/);
  assert.match(src,/\.disabled\(!open\)/);
  assert.match(src,/\.accessibilityIdentifier\("expedition-site-/);
});

test('accessibility-size gameplay puts one header and sum inside the board tools scroll',()=>{
  const src=read('ios/Puzzall/Views/Game/GameView.swift');
  const layout=src.split('private func content(_ session: GameSession)')[1].split('private func headerAndSum')[0];
  assert.match(layout,/if !typeSize\.isAccessibilitySize \{\s*headerAndSum\(session\)\s*\}\s*GeometryReader/);
  assert.match(layout,/ScrollView \{\s*VStack\(spacing: 16\) \{\s*if typeSize\.isAccessibilitySize \{\s*headerAndSum\(session\)\s*\}\s*playableBoard\(session\)[\s\S]*?bottomTools/);
  const header=src.split('private func headerAndSum')[1].split('private func playableBoard')[0];
  assert.match(header,/header\(session\)[\s\S]*?session\.puzzle\.magicConstant/);
  const native=read('ios/PuzzallUITests/ExpeditionUITests.swift');
  assert.match(native,/^import XCTest\nimport UIKit/m);
  assert.match(native,/if UIDevice\.current\.userInterfaceIdiom == \.pad \{\s*XCUIDevice\.shared\.orientation = \.landscapeLeft/);
});
