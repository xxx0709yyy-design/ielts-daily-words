#!/usr/bin/env bash
# 一键完成：建 GitHub 公开仓库并上传本目录 + 配置 4 个 Secrets
# 前提：已安装并登录 gh CLI（gh auth login），且已按 .env.example 填好 .env
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

if [ ! -f .env ]; then
  echo "请先复制 .env.example 为 .env 并填入 Webhook 与 Secret"; exit 1
fi
set -a; source .env; set +a

for k in REPO_NAME DING_WEBHOOK_1 DING_WEBHOOK_2; do
  [ -n "${!k:-}" ] || { echo "缺少 $k"; exit 1; }
done

gh auth status >/dev/null || { echo "请先执行 gh auth login"; exit 1; }
USER="$(gh api user -q .login)"
REPO="$USER/$REPO_NAME"

# 1. 建公开仓库并推送（Public 以便 jsDelivr 匿名访问图片）
if gh repo view "$REPO" >/dev/null 2>&1; then
  echo "仓库已存在：$REPO"
  git remote add origin "https://github.com/$REPO.git" 2>/dev/null || true
  git push -u origin main --force
else
  gh repo create "$REPO_NAME" --public --source=. --remote=origin --push
fi

# 2. 开启 Actions GITHUB_TOKEN 写权限（提交图片与台账）
gh api -X PUT "repos/$REPO/actions/permissions/workflow" \
  -F default_workflow_permissions=write \
  -F can_approve_pull_request_reviews=false >/dev/null

# 3. 配置 4 个 Secrets（Secret 留空则按关键词模式，无需）
printf '%s' "$DING_WEBHOOK_1" | gh secret set DING_WEBHOOK_1 --repo "$REPO"
printf '%s' "${DING_SECRET_1:-}" | gh secret set DING_SECRET_1 --repo "$REPO"
printf '%s' "$DING_WEBHOOK_2" | gh secret set DING_WEBHOOK_2 --repo "$REPO"
printf '%s' "${DING_SECRET_2:-}" | gh secret set DING_SECRET_2 --repo "$REPO"

echo "=== 部署完成：$REPO ==="
echo "手动试跑：gh workflow run daily-ielts.yml --repo $REPO"
echo "查看运行：gh run watch --repo $REPO"
