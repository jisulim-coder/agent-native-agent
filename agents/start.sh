#!/usr/bin/env bash
# 분야 전문 에이전트 5개를 tmux 세션으로 띄운다(이미 있으면 건너뜀). 모델: Sonnet
# 권한은 permissions.json: 묻기 모드 · 파일 쓰기·웹 접속 금지 · 묻지 않고 쓰는 것은 플랫폼 API에 대한 curl과 읽기 보조(head·jq·grep 등)만
set -u
cd "$(dirname "$0")"
for id in ana-solar ana-helio ana-radiation ana-iono ana-geomag; do
  s="sw-$id"
  if tmux has-session -t "$s" 2>/dev/null; then echo "$s: 이미 떠 있음"; continue; fi
  tmux new-session -d -s "$s" -x 200 -y 50 -c "$PWD/$id" "claude --model sonnet --settings $PWD/permissions.json"
  echo "$s: 시작"
done
