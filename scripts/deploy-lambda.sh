#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -f deploy.env ]]; then
  # shellcheck disable=SC1091
  source deploy.env
fi

: "${LAMBDA_FUNCTION_NAME:?Set LAMBDA_FUNCTION_NAME in deploy.env}"
AWS_REGION="${AWS_REGION:-eu-central-1}"

echo "Installing dependencies..."
(cd lambda && npm ci --omit=dev)

mkdir -p dist
ZIP="$ROOT/dist/function.zip"
rm -f "$ZIP"
(cd lambda && zip -rq "$ZIP" index.js package.json node_modules)

echo "Uploading to Lambda $LAMBDA_FUNCTION_NAME ($AWS_REGION)..."
aws lambda update-function-code   --function-name "$LAMBDA_FUNCTION_NAME"   --zip-file "fileb://$ZIP"   --region "$AWS_REGION"

echo "Done: $ZIP"
