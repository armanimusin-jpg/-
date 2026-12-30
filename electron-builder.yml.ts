appId: com.legaldept.tasks
productName: Юридическое управление
directories:
  output: release
  buildResources: build
files:
  - dist/**
  - dist-electron/**
  - package.json
  - "!node_modules/**/*"
extraMetadata:
  main: dist-electron/main.js
win:
  target:
    - target: nsis
      arch: [x64]
  artifactName: legal-tasks-${version}-setup.${ext}
nsis:
  oneClick: false
  perMachine: false
  allowToChangeInstallationDirectory: true
  createDesktopShortcut: true
  createStartMenuShortcut: true
  shortcutName: Юридическое управление