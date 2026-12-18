# 珍道中 公式サイト

- `index.html` … サイト本体（1ファイル。画像も中に入っている）
- `netlify/functions/log.mjs` … 「旅の記録」用。note と YouTube「ゆっきーを追え」の新着を読んで `/api/log` で返す（1時間ごとに取り直し）
- `netlify.toml` … Netlify の設定

修正は Claude に頼めば、このリポジトリを直して Netlify が自動で公開し直す。
