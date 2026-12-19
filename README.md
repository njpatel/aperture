<img src="overlay/apps/web/public/aperture.svg" width="52" alt="">

# Aperture (alpha)

> [!WARNING]
> **Aperture is alpha software.** Expect bugs and changes to how channels work. A T3 update can break compatibility. Try the Channels demo before using Aperture for important work.

A custom frontend for T3 Code. Give a project a **#channel** with a coordinating thread, a tab for each piece of work and a sidebar that shows who needs an answer.

Aperture is an unofficial project based on [T3 Code](https://github.com/pingdotgg/t3code). It has no affiliation with or endorsement from T3 Tools, Inc. You keep the desktop app, servers and provider accounts you already use.

## Install with your agent

Paste this into a T3 Code thread on the computer running the desktop app.

> Install Aperture from https://github.com/njpatel/aperture. Read AGENTS.md, match my desktop version exactly, verify the download and give me the folder to trust.

A custom frontend has the desktop app's permissions, including access to conversations and commands. Review the source before trusting it. Save drafts, open **View → Use Custom Frontend…**, choose the folder your agent gives you and click **Trust and Use**. T3 reloads the window.

To try it first, open **Open Channels demo** in the command palette. The demo uses fictional projects. Its messages disappear when you leave.

## Work in a channel

1. Enable **Thread groups** under Settings → Labs for each participating environment.
2. Choose **New channel** or **Turn into channel…**. Give the coordinator a goal and choose the default models.
3. Keep the coordinator in the first tab. Open workers from the right sidebar and use the second row for the selected thread's browser, terminal and other tools.
4. Type `#` to reference another channel. Selecting it inserts a reference to its coordinator. You decide when to send.

## Golden Hour

[Golden Hour](themes/golden-hour.json) is an optional theme for Aperture and T3 Code. Light mode pairs warm paper with dark brown text. Dark mode uses charcoal, cream and amber, with quiet scrollbars and subtle pane borders. The dark palette takes inspiration from Rex's Sonoran Dusk.

To install it, paste this into a thread on the machine running your T3 desktop app.

> Install the Golden Hour theme from https://github.com/njpatel/aperture/blob/main/themes/golden-hour.json. Keep my current light, dark or system preference and leave my workspace layout unchanged.

You can also download the JSON and import it in **Settings → Appearance → Create theme**. For rounded panes with narrow gaps in Aperture, choose **Inset** under **Settings → Appearance → Workspace panes**.

## Updates and rollback

> Update Aperture from https://github.com/njpatel/aperture for my installed T3 desktop version. Keep a rollback copy.

> Roll back Aperture to the last verified build for this T3 version.

You can always choose **View → Restore Bundled Frontend** in the desktop app, even if a custom build won't load. Your T3 conversations stay on their servers.

## Releases

[Downloads](https://github.com/njpatel/aperture/releases) list the exact T3 desktop version each ZIP supports. Install the matching release even if another one is newer. Aperture is in alpha for both the stable and nightly versions of T3 Code. Each ZIP includes its source revisions, checksums and third-party notices.

[Agent instructions](AGENTS.md) · [Build and release guide](CONTRIBUTING.md) · [MIT license](LICENSE) · [Upstream branding policy](TRADEMARK.md)
