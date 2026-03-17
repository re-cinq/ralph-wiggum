const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const config = require('./config');
const { ensureDir } = require('./file-utils');

function parseProjectSpec(projectSpec, resultDir) {
  const spec = projectSpec.trim();

  const gitMatch = spec.match(/^(https?:\/\/[^\s#]+)(#(.+))?$/);
  if (gitMatch) {
    const repoUrl = gitMatch[1];
    const subfolder = gitMatch[3] || '';
    const repoName = repoUrl.split('/').pop().replace('.git', '');
    const repoPath = path.join(resultDir, config.REPOS_DIR, repoName);

    return {
      type: 'git',
      repoUrl,
      subfolder,
      repoPath,
      projectPath: subfolder ? path.join(repoPath, subfolder) : repoPath
    };
  }

  const absolutePath = path.isAbsolute(spec) ? spec : path.resolve(resultDir, spec);
  return { type: 'local', projectPath: absolutePath };
}

function setupGitProject(projectInfo, resultDir) {
  if (projectInfo.type !== 'git') return;

  const reposDir = path.join(resultDir, config.REPOS_DIR);
  ensureDir(reposDir);

  console.log(`Setting up git repository: ${projectInfo.repoUrl}`);

  if (fs.existsSync(projectInfo.repoPath)) {
    console.log(`Repository exists, updating...`);
    try {
      execSync('git pull', { cwd: projectInfo.repoPath, stdio: 'inherit' });
    } catch (error) {
      console.error(`Failed to update repository: ${error.message}`);
    }
  } else {
    console.log(`Cloning repository...`);
    try {
      execSync(`git clone ${projectInfo.repoUrl} ${projectInfo.repoPath}`, {
        cwd: reposDir,
        stdio: 'inherit'
      });
    } catch (error) {
      console.error(`Failed to clone repository: ${error.message}`);
      process.exit(1);
    }
  }

  if (projectInfo.subfolder) {
    console.log(`Using subfolder: ${projectInfo.subfolder}`);
  }

  console.log(`Project path: ${projectInfo.projectPath}\n`);
}

module.exports = {
  parseProjectSpec,
  setupGitProject
};
