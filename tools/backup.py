#!/usr/bin/env python3
"""
Nightly backup of the server's own data to Google Drive, for a server on Linux with systemd (see "Backups" in
AMC-QUIZ.md). Needs rclone, and nothing else outside Python.

  python3 tools/backup.py setup             connect Google Drive, turn on the nightly timer, make a first backup
  python3 tools/backup.py run               back up now
  python3 tools/backup.py status            the backups on Drive, and when the next one runs
  python3 tools/backup.py restore [backup]  unpack a backup (default: the newest; a name, or a downloaded file) into a
                                            new folder, and print how to put it in place
  python3 tools/backup.py local <folder>    write a backup into a folder on this computer; doesn't use Drive

Backups hold passwords and players' IPs: keep them out of the repo.
"""
import configparser
import datetime
import getpass
import io
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tarfile
import tempfile
import time
from contextlib import closing
from pathlib import Path

KEEP_DAYS = 30  # nightly backups kept on Drive
CHAT_DAYS = 60  # chat in each backup; with KEEP_DAYS, chat is gone from Drive after 90 days
RUN_AT = '04:00'  # the server's local time

ROOT = Path(__file__).resolve().parent.parent
REMOTE = 'amcdrive'
FOLDER = 'AMC Showdown backups'
RCLONE_CONFIG = Path.home() / '.config' / 'amc-backup' / 'rclone.conf'  # the Drive sign-in, never backed up
SERVICE = 'amc-showdown'
UNIT = 'amc-backup'
NAME = re.compile(r'amc-backup-(\d{4}-\d{2}-\d{2})-\d{6}\.tar\.gz')


def rclone(*args, **kwargs):
    kwargs.setdefault('check', True)
    return subprocess.run(['rclone', '--config', str(RCLONE_CONFIG), *args], text=True, **kwargs)


def files_under(folder):
    """Regular files only: logs/chat has links to today's file, and logs/repl has sockets."""
    return sorted(p for p in (ROOT / folder).rglob('*') if p.is_file() and not p.is_symlink())


def unchanged_repo_files():
    """Files in config/ that come with the repo. An old copy must not replace a newer one, unless it was edited."""
    def git(*args):
        out = subprocess.run(['git', '-C', str(ROOT), 'ls-files', '-z', *args, 'config'], capture_output=True, text=True)
        return set(filter(None, out.stdout.split('\0')))
    return git() - git('-m')


def pick_files():
    skip = unchanged_repo_files()
    picked = [p for p in files_under('config') if str(p.relative_to(ROOT)) not in skip]
    picked += sorted((ROOT / 'logs').glob('*.jsonl'))  # saved answers, player reports
    picked += files_under('logs/modlog') + files_under('logs/tickets')
    oldest = time.time() - CHAT_DAYS * 86400
    picked += [p for p in files_under('logs/chat') if p.stat().st_mtime >= oldest]
    picked += [p for bank in ('amc', 'famat', 'mathcounts', 'aime') if (p := ROOT / 'data' / bank / 'difficulty.json').is_file()]
    return [p for p in picked if p.name != 'README.md']


def make_backup(folder):
    stamp = datetime.datetime.now().strftime('%Y-%m-%d-%H%M%S')
    target = Path(folder) / f'amc-backup-{stamp}.tar.gz'
    count = 0
    # owner-only from the start: it holds passwords
    with open(os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as raw, \
            tarfile.open(fileobj=raw, mode='w:gz') as tar:
        def add(path, name):
            nonlocal count
            try:
                tar.add(path, name)
                count += 1
            except FileNotFoundError:
                pass  # deleted or renamed by the server since it was listed
        for path in pick_files():
            add(path, f'server/{path.relative_to(ROOT)}')
        # a database can't be copied as a file while the server writes to it, so SQLite makes the copy
        for path in sorted((ROOT / 'databases').glob('*.db')):
            with tempfile.TemporaryDirectory(dir=folder) as tmp:
                copy = Path(tmp) / path.name
                with closing(sqlite3.connect(path, timeout=60)) as src, closing(sqlite3.connect(copy)) as dst:
                    src.backup(dst)
                add(copy, f'server/databases/{path.name}')
        unit = Path(f'/etc/systemd/system/{SERVICE}.service')
        if unit.is_file() and os.access(unit, os.R_OK):
            add(unit, f'system/{unit.name}')
    print(f'{target.name}: {count} files, {target.stat().st_size / 1e6:.1f} MB')
    return target


def list_backups():
    """Names on Drive, oldest first."""
    # reads from the top, because the folder doesn't exist before the first backup
    out = rclone('lsf', '-R', '--files-only', '--include', f'/{FOLDER}/*', f'{REMOTE}:', stdout=subprocess.PIPE).stdout
    names = [line.rsplit('/', 1)[-1] for line in out.splitlines()]
    return sorted(n for n in names if NAME.fullmatch(n))


def too_old(names):
    """All but the last backup of each of the newest KEEP_DAYS days that have one, so time spent off deletes nothing."""
    last_of_day = {NAME.fullmatch(n)[1]: n for n in sorted(names)}
    keep = {last_of_day[day] for day in sorted(last_of_day)[-KEEP_DAYS:]}
    return [n for n in sorted(names) if n not in keep]


def run():
    need_setup()
    with tempfile.TemporaryDirectory(prefix='amc-backup-', dir=RCLONE_CONFIG.parent) as tmp:
        target = make_backup(tmp)
        rclone('copyto', str(target), f'{REMOTE}:{FOLDER}/{target.name}')
        # old backups go only once the new one is on Drive and matches
        rclone('check', '--one-way', tmp, f'{REMOTE}:{FOLDER}')
    names = list_backups()
    if target.name not in names:
        sys.exit('The upload is not on Drive. Nothing was deleted.')
    old = too_old(names)
    for name in old:
        # not to Drive's trash, where chat would stay for another 30 days
        rclone('deletefile', '--drive-use-trash=false', f'{REMOTE}:{FOLDER}/{name}')
    print(f'Saved to Google Drive > {FOLDER}. Backups there: {len(names) - len(old)}. Old ones deleted: {len(old)}.')


def need_setup():
    if not shutil.which('rclone'):
        sys.exit('rclone is missing. Run: sudo apt update && sudo apt install -y rclone')
    if not RCLONE_CONFIG.is_file():
        sys.exit('Google Drive is not connected yet. Run: python3 tools/backup.py setup')


def connect_drive():
    print('Paste the client ID and secret from Google (see "Backups" in AMC-QUIZ.md). The secret stays hidden.')
    client_id = input('Client ID: ').strip()
    secret = getpass.getpass('Client secret: ').strip()
    if not client_id.endswith('.apps.googleusercontent.com') or not secret:
        sys.exit('That is not a client ID and secret. The ID ends in .apps.googleusercontent.com')
    # drive.file: this sign-in only reaches files it made itself, not the rest of the Drive
    conf = configparser.RawConfigParser()
    conf[REMOTE] = {'type': 'drive', 'client_id': client_id, 'client_secret': secret, 'scope': 'drive.file'}
    text = io.StringIO()
    conf.write(text)
    RCLONE_CONFIG.parent.mkdir(parents=True, exist_ok=True)
    RCLONE_CONFIG.parent.chmod(0o700)
    pending = RCLONE_CONFIG.with_suffix('.new')
    pending.unlink(missing_ok=True)
    with open(os.open(pending, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as f:
        f.write(text.getvalue())
    print('\nOpen the http://127.0.0.1:53682 link below in the browser on your PC. It only loads if this window was '
          'opened with ssh -L 53682:localhost:53682\n')
    done = subprocess.run(['rclone', '--config', str(pending), '--auto-confirm', 'config', 'reconnect', f'{REMOTE}:'])
    conf.read(pending)
    if done.returncode or not conf[REMOTE].get('token'):
        pending.unlink(missing_ok=True)
        sys.exit('Not connected. Run setup again.')
    pending.replace(RCLONE_CONFIG)


def install_timer():
    service = f"""[Unit]
Description=Back up {SERVICE} to Google Drive
Wants=network-online.target
After=network-online.target
StartLimitIntervalSec=2h
StartLimitBurst=4

[Service]
Type=oneshot
User={getpass.getuser()}
ExecStart="{sys.executable}" "{ROOT / 'tools' / 'backup.py'}" run
Nice=10
Restart=on-failure
RestartSec=15min
"""
    # Persistent: if the server was off at that time, it runs when it is back on
    timer = f"""[Unit]
Description=Nightly {SERVICE} backup

[Timer]
OnCalendar=*-*-* {RUN_AT}
Persistent=true

[Install]
WantedBy=timers.target
"""
    print('\nTurning on the nightly timer (sudo may ask for your password).')
    for name, text in ((f'{UNIT}.service', service), (f'{UNIT}.timer', timer)):
        subprocess.run(['sudo', 'tee', f'/etc/systemd/system/{name}'], input=text, text=True, check=True,
                       stdout=subprocess.DEVNULL)
    subprocess.run(['sudo', 'systemctl', 'daemon-reload'], check=True)
    subprocess.run(['sudo', 'systemctl', 'enable', '--now', f'{UNIT}.timer'], check=True)


def setup():
    if os.geteuid() == 0:
        sys.exit('Run this without sudo, as the user the server runs as.')
    if not shutil.which('rclone'):
        need_setup()
    if not RCLONE_CONFIG.is_file() or input('Google Drive is already connected. Sign in again? [y/N] ').lower() == 'y':
        connect_drive()
    run()
    install_timer()
    config = ROOT / 'config' / 'config.js'
    if not config.is_file() or not re.search(r'^\s*exports\.logchat\s*=\s*true', config.read_text(), re.M):
        print('\nChat is not being saved, so it is not in the backups. To save it from now on, set '
              'exports.logchat = true; in config/config.js.')
    print(f'\nDone. It backs up every night at {RUN_AT}.')


def status():
    need_setup()
    names = list_backups()
    print(f'{len(names)} backups in Google Drive > {FOLDER}')
    for name in names[-5:]:
        print(f'  {name}')
    subprocess.run(['systemctl', 'list-timers', '--no-pager', f'{UNIT}.timer'])
    print(f'What the last run said: journalctl -u {UNIT} -n 20')


def restore(which=None):
    folder = Path.home() / f'amc-restore-{datetime.datetime.now():%Y-%m-%d-%H%M%S}'
    if which and Path(which).is_file():
        archive = Path(which)
        folder.mkdir(mode=0o700)
    else:
        need_setup()
        names = list_backups()
        name = which or (names[-1] if names else None)
        if name not in names:
            sys.exit(f'{name or "A backup"} is not on Drive. See: python3 tools/backup.py status')
        folder.mkdir(mode=0o700)
        archive = folder / name
        rclone('copyto', f'{REMOTE}:{FOLDER}/{name}', str(archive))
    with tarfile.open(archive) as tar:
        # blocks files that would land outside the folder; older Pythons don't have it
        tar.extractall(folder, **({'filter': 'data'} if hasattr(tarfile, 'data_filter') else {}))
    print(f"""Unpacked {archive.name} into {folder}
Nothing on the server has changed. To use everything in it, replacing what the server has now:

  sudo systemctl stop {SERVICE}
  rm -f "{ROOT}"/databases/*.db-wal "{ROOT}"/databases/*.db-shm
  cp -a "{folder}/server/." "{ROOT}/"
  sudo systemctl start {SERVICE}

For one file only, stop the server, copy that file from {folder}/server, and start it again.""")


def main():
    command, *args = sys.argv[1:] or ['help']
    commands = {'setup': (setup, 0, 0), 'run': (run, 0, 0), 'status': (status, 0, 0), 'restore': (restore, 0, 1),
                'local': (make_backup, 1, 1)}
    if command not in commands or not commands[command][1] <= len(args) <= commands[command][2]:
        sys.exit(__doc__.strip())
    try:
        commands[command][0](*args)
    except subprocess.CalledProcessError as err:
        sys.exit(f'Failed: {" ".join(map(str, err.cmd))} (see the message above)')
    except KeyboardInterrupt:
        sys.exit('\nStopped.')


if __name__ == '__main__':
    main()
