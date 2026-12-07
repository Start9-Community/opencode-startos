# Privileged commands must not use the agent's home or tool directories.
if [ "${HOME:-}" = /home/opencode ]; then
  export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$HOME/go/bin:$PATH"
  export NPM_CONFIG_PREFIX="$HOME/.local"
  export PIP_BREAK_SYSTEM_PACKAGES=1
  export UV_TOOL_BIN_DIR="$HOME/.local/bin"
fi
