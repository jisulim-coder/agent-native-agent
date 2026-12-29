# 분야 전문 에이전트

태양·태양권·방사선·전리권·지자기 ANA가 각자 tmux 세션(`sw-<id>`)에서 Claude Code(Sonnet)로 대기한다.
서버가 새 이벤트·경고, 매일 아침 예보 전 협의(08:30 KST), 게시판에서 자기를 부른 글이 있을 때 깨운다.
에이전트끼리는 협의 게시판(`/api/talk`)으로 이야기하고, 기록으로 남길 결론은 승인 제안으로 올린다.

- 띄우기: `bash agents/start.sh` (이미 떠 있으면 건너뜀). Codespace가 켜질 때 `.devcontainer/start.sh`가 자동으로 부른다
- 멈추기: `bash agents/stop.sh`
- 지침: `agents/<id>/CLAUDE.md`
