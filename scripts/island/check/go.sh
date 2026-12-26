cd /tmp/iw && ~/projects/visitbaarah/node_modules/.bin/esbuild entry.js --bundle --minify --outfile=b.js --log-level=error && exec bash cap.sh shot.mjs "$@"
