#!/usr/bin/env python3
"""將根目錄 CHANGELOG.md 編譯為 App 離線用的 app/src/main/assets/changelog.js，
並提供正式發佈用的 Release Notes 擷取與版本號一致性檢查。

用法：
  python3 tools/build_changelog.py                  產生 changelog.js（並檢查與 build.gradle 一致）
  python3 tools/build_changelog.py --check          只檢查版本一致與 changelog.js 是否最新（給 CI 用）
  python3 tools/build_changelog.py --notes 0.22     輸出指定版本的 GitHub Release Notes（Markdown）
"""
import argparse, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHANGELOG = os.path.join(ROOT, 'CHANGELOG.md')
GRADLE = os.path.join(ROOT, 'app/build.gradle')
OUT = os.path.join(ROOT, 'app/src/main/assets/changelog.js')
REPO_URL = 'https://github.com/ZLO-25/Run-Navigator'


def read_gradle_version():
    with open(GRADLE, encoding='utf-8') as f:
        txt = f.read()
    mc = re.search(r'versionCode\s+(\d+)', txt)
    mn = re.search(r"versionName\s+'([^']+)'", txt)
    if not mc or not mn:
        raise RuntimeError('無法從 app/build.gradle 讀取 versionCode / versionName')
    return int(mc.group(1)), mn.group(1).strip()


def parse_changelog(path=CHANGELOG):
    with open(path, encoding='utf-8') as f:
        lines = f.read().splitlines()

    releases = []
    cur = None
    cur_sec = None

    for raw in lines:
        line = raw.rstrip()
        m_ver = re.match(r'^##\s+\[([^\]]+)\]\s*-\s*(\d{4}-\d{2}-\d{2})\s*$', line)
        if m_ver:
            cur = {
                'version': m_ver.group(1).strip(),
                'date': m_ver.group(2).strip(),
                'sections': []
            }
            releases.append(cur)
            cur_sec = None
            continue
        if cur is None:
            continue
        m_sec = re.match(r'^###\s+(.+?)\s*$', line)
        if m_sec:
            cur_sec = {'type': m_sec.group(1).strip(), 'items': []}
            cur['sections'].append(cur_sec)
            continue
        m_item = re.match(r'^-\s+(.+?)\s*$', line)
        if m_item and cur_sec is not None:
            cur_sec['items'].append(m_item.group(1).strip())

    if not releases:
        raise RuntimeError('CHANGELOG.md 沒有任何 `## [版本] - YYYY-MM-DD` 區段')
    for r in releases:
        if not r['sections'] or not any(s['items'] for s in r['sections']):
            raise RuntimeError(f'CHANGELOG.md 版本 {r["version"]} 沒有任何變更條目')
    return releases


def format_release_notes(rel, version_code=None, apk_name=None, sha256=None):
    v = rel['version']
    out = [f'## Run Navigator v{v}（{rel["date"]}）', '']
    icon_map = {'新增': '✨', '修正': '🛠', '優化': '⚡', '變更': '🔄', '移除': '🗑'}
    for sec in rel['sections']:
        ico = icon_map.get(sec['type'], '•')
        out.append(f'### {ico} {sec["type"]}')
        for item in sec['items']:
            out.append(f'- {item}')
        out.append('')

    out.append('---')
    out.append('### 📦 安裝與驗證資訊')
    meta = [f'- **版本**：`v{v}`' + (f'（Build `{version_code}`）' if version_code else '')]
    if apk_name:
        meta.append(f'- **Android APK**：`{apk_name}`（正式簽章版，可直接覆蓋升級，既有設定與紀錄皆保留）')
    if sha256:
        meta.append(f'- **SHA-256**：`{sha256}`')
    meta.append(f'- **網頁版**：https://zlo-25.github.io/Run-Navigator/')
    meta.append(f'- **完整更新紀錄**：[CHANGELOG.md]({REPO_URL}/blob/main/CHANGELOG.md)')
    out.extend(meta)
    out.append('')
    return '\n'.join(out)


def render_js(version_code, version_name, releases):
    payload = {
        'version': version_name,
        'versionCode': version_code,
        'date': releases[0]['date'],
        'repoUrl': REPO_URL,
        'releasesUrl': REPO_URL + '/releases',
        'releases': releases,
    }
    return (
        '// 由 tools/build_changelog.py 從 CHANGELOG.md 自動產生，不要手改\n'
        'window.APP_RELEASE = ' + json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + ';\n'
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true', help='只檢查版本一致性與 changelog.js 是否最新')
    ap.add_argument('--notes', metavar='VER', help='輸出指定版本的 GitHub Release Notes Markdown')
    ap.add_argument('--apk-name', default='', help='選填：Release Notes 顯示的 APK 檔名')
    ap.add_argument('--sha256', default='', help='選填：Release Notes 顯示的 APK SHA-256')
    args = ap.parse_args()

    vcode, vname = read_gradle_version()
    releases = parse_changelog()

    if args.notes:
        target = args.notes.lstrip('v')
        rel = next((r for r in releases if r['version'] == target), None)
        if not rel:
            print(f'❌ CHANGELOG.md 找不到版本 {target}', file=sys.stderr)
            sys.exit(1)
        print(format_release_notes(
            rel,
            version_code=vcode if target == vname else None,
            apk_name=args.apk_name or f'RunNavigator-v{target}.apk',
            sha256=args.sha256 or None,
        ))
        return

    if releases[0]['version'] != vname:
        print(
            f'❌ 版本不一致：app/build.gradle 是 v{vname}，但 CHANGELOG.md 最新一筆是 v{releases[0]["version"]}',
            file=sys.stderr,
        )
        sys.exit(1)

    js = render_js(vcode, vname, releases)
    if args.check:
        if not os.path.exists(OUT) or open(OUT, encoding='utf-8').read() != js:
            print('❌ changelog.js 不是最新，請跑 python3 tools/build_changelog.py', file=sys.stderr)
            sys.exit(1)
        print(f'版本日誌檢查通過：v{vname} (Build {vcode})，共 {len(releases)} 個歷史版本，changelog.js 是最新的')
        return

    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(js)
    print(f'已產生 {os.path.relpath(OUT, ROOT)}（v{vname} Build {vcode}，共 {len(releases)} 版，{len(js) // 1024} KB）')


if __name__ == '__main__':
    main()
