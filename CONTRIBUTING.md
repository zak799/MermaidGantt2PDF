# Contributing to MermaidGantt2PDF

Thank you for your interest in contributing to MermaidGantt2PDF. Contributions, bug reports, feature requests and documentation improvements are welcome.

## Getting Started

1. Fork the repository.
2. Clone your fork.
3. Install the dependencies using `npm install`.
4. Create a branch for your changes.

```bash
git clone https://github.com/YOUR_USERNAME/MermaidGantt2PDF.git
cd MermaidGantt2PDF
npm install
git checkout -b feature/your-feature
```

## Development

Build the plugin:

```bash
npm run build
```

Build prod:

```bash
npm run version
```

The compiled plugin is generated as `main.js`.

## Reporting Bugs

When reporting a bug, please include:

- A clear description of the issue.
- Steps to reproduce it.
- Your Obsidian version.
- Your operating system.
- Relevant console errors or logs.
- Expected and actual behaviour.

## Suggesting Features

Feature requests should explain:

- The problem the feature would solve.
- How you expect it to work.
- Why it would be useful to other users.

## Pull Requests

1. Create a branch for your changes.
2. Keep changes focused on a specific issue or feature.
3. Ensure the plugin builds successfully.
4. Test your changes inside Obsidian.
5. Submit a pull request describing your changes.

Please avoid unrelated changes or unnecessary dependencies.

## Code Guidelines

- Use TypeScript.
- Follow the existing project structure and conventions.
- Keep dependencies and bundle size minimal.
- Preserve compatibility with supported Obsidian versions.
- Avoid introducing unnecessary network requests.
- Do not commit `node_modules` or generated temporary files.
- Please follow required [obisdian guidelines](https://docs.obsidian.md/) for contributions

## Security Issues

Please do not publicly disclose vulnerabilities that could affect users. Report security concerns privately to the repository maintainer.

## Licence

By contributing, you agree that your contributions will be distributed under the project's existing licence.