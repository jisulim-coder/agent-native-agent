#!/usr/bin/env bash
for id in ana-solar ana-helio ana-radiation ana-iono ana-geomag; do tmux kill-session -t "sw-$id" 2>/dev/null && echo "sw-$id: 멈춤"; done
