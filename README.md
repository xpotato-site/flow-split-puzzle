# 配管分配パズル

同じ入口と出口を結ぶ二つの枝で、抵抗を選んで水の流れを分ける日本語の学習ゲームです。

[ゲームを開く](dist/flow-split-puzzle/index.html)。ローカルではこの HTML をブラウザーで開くだけで遊べます。左右の抵抗を選ぶと図と現在値が変わります。「答え合わせ」で目標と照合してください。「もう一度試す」は現在のステージを、「はじめから」は全ステージの進捗をリセットします。進捗はページを閉じると消えます。

## 更新と確認

配布物は同じフォルダーの HTML、CSS、JavaScript 2 本で構成します。編集先は [src/flow-split-puzzle](src/flow-split-puzzle/) です。リポジトリのルートで Node.js 24 の標準機能だけを使います。

```sh
node src/flow-split-puzzle/build.mjs
node --permission --allow-fs-read=. src/flow-split-puzzle/build.mjs --check
node --permission --allow-fs-read=. --test --test-isolation=none "tests/flow-split-puzzle/*.test.cjs"
```

テストは全21通りの選択、単位換算、判定と再挑戦、配布物のバイト一致、ローカル資産と CSP を確認します。操作テストには簡易 DOM を使います。Chromium 158 で、320・390・1280 px の表示とキーボード操作を確認しました。第2題で比だけ合う誤答を拒否し、第3題で分配が同じ3通りと異なる差圧を確認しました。専用の読み上げソフト、実配管は未検証です。ソースと配布物の保全のみで、プレイサイトは配備していません。

[モデルと正解条件](docs/adr/flow-split-puzzle.md) · [ステージで観察できること](docs/insights/flow-split-puzzle.md)
