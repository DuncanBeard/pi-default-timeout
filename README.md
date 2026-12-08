# pi-default-timeout

Gives pi's `bash` and `powershell` tools a default timeout. Pi has none, so a `chezmoi apply` once sat at an interactive prompt for 97 minutes.

A call that passes its own `timeout` keeps it. Every other call stops after 600 seconds.

## Install

```bash
pi install git:github.com/DuncanBeard/pi-default-timeout
```

Try it without installing:

```bash
pi -e git:github.com/DuncanBeard/pi-default-timeout
```

## Configuration

`defaultShellTimeout`, in seconds, in `~/.pi/agent/settings.json` or a trusted project's `.pi/settings.json`:

```json
{
  "defaultShellTimeout": 300
}
```

Valid values are numbers above 0 up to 2147483. Anything else falls back to 600 and shows a warning at startup.

## What the model is told

Each active shell tool gets one line in the system prompt: "Commands without a `timeout` stop after N seconds. Pass a larger `timeout` for commands expected to run longer, such as full builds, installs or test suites." Without it the model believes there is no default and loses work to surprise kills.

## Not covered

- Your own `!` commands.
- Tools from other extensions.
