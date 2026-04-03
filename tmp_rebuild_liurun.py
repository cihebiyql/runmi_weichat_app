import json
import re
from pathlib import Path
from docx import Document

ROOT = Path(r"C:\Users\ciheb\Desktop\runmi_work\进化岛\小程序开发")
DOCX_PATH = ROOT / '刘润进化岛朋友圈.docx'
JSON_PATH = ROOT / 'database-schemas' / 'liurun_moments.json'
POSTS_JS = ROOT / 'cloudfunctions' / 'posts' / 'index.js'
TIMELINE_JS = ROOT / 'miniprogram' / 'pages' / 'timeline' / 'timeline.js'

ENV_ID = 'cloud1-2g03b7kc5ac8bbb8'
AVATAR_PATH = '/assets/avatars/liurun.jpg'
AUTHOR_NAME = '刘润'
COVER_SIGNATURE = '数学出身，微软14年，一个只信底层逻辑的商业顾问'
COVER_BG = f'cloud://{ENV_ID}/moments/moment-09.png'

IMAGE_MAP = {
    '2016': [
        f'cloud://{ENV_ID}/moments/moment-01.png',
        f'cloud://{ENV_ID}/moments/moment-02.png',
        f'cloud://{ENV_ID}/moments/moment-03.png',
        f'cloud://{ENV_ID}/moments/moment-04.png',
        f'cloud://{ENV_ID}/moments/moment-05.png',
    ],
    '2017': [f'cloud://{ENV_ID}/moments/moment-06.jpeg'],
    '2018': [f'cloud://{ENV_ID}/moments/moment-07.jpg'],
    '2019': [f'cloud://{ENV_ID}/moments/moment-08.jpg'],
    '2020': [],
    '2021': [f'cloud://{ENV_ID}/moments/moment-09.png'],
    '2022': [],
    '2023': [],
    '2024': [],
    '2025': [],
    '2026': [f'cloud://{ENV_ID}/moments/moment-10.png'],
}

YEAR_RE = re.compile(r'^(20\d{2})年$')

def parse_docx():
    doc = Document(str(DOCX_PATH))
    sections = []
    current = None
    for para in doc.paragraphs:
        text = para.text.strip('\n')
        stripped = text.strip()
        match = YEAR_RE.match(stripped)
        if match:
            if current:
                sections.append(current)
            current = {'year': match.group(1), 'lines': []}
            continue
        if current is None:
            continue
        # preserve blank lines
        current['lines'].append(text)
    if current:
        sections.append(current)

    posts = []
    for sec in sections:
        year = sec['year']
        lines = sec['lines'][:]
        # trim leading/trailing empty lines
        while lines and lines[0].strip() == '':
            lines.pop(0)
        while lines and lines[-1].strip() == '':
            lines.pop()
        # collapse consecutive blank lines
        collapsed = []
        prev_empty = False
        for line in lines:
            if line.strip() == '':
                if not prev_empty:
                    collapsed.append('')
                prev_empty = True
            else:
                collapsed.append(line)
                prev_empty = False
        content = '\n'.join(collapsed)
        posts.append({
            'year': year,
            'date': f'{year}年',
            'content': content,
            'images': IMAGE_MAP.get(year, [])
        })
    return posts


def write_json(posts):
    JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    JSON_PATH.write_text(json.dumps(posts, ensure_ascii=False, indent=2), encoding='utf-8')


def build_seed_posts(posts):
    items = []
    for post in posts:
        year = post['year']
        content = json.dumps(post['content'], ensure_ascii=False)
        images = json.dumps(post['images'], ensure_ascii=False)
        item = (
            '  {\n'
            f'    year: "{year}",\n'
            f'    date: "{post["date"]}",\n'
            f'    content: {content},\n'
            f'    images: {images},\n'
            '    likes: [],\n'
            '    comments: [],\n'
            f'    authorName: "{AUTHOR_NAME}",\n'
            f'    authorAvatar: "{AVATAR_PATH}",\n'
            '    authorOpenid: "",\n'
            '    visibility: "public",\n'
            '    commentCount: 0,\n'
            f'    createdAt: new Date("{year}-01-01T00:00:00.000Z")\n'
            '  }'
        )
        items.append(item)
    return 'const seedPosts = () => ([\n' + ',\n'.join(items) + '\n]);\n'


def replace_seed_posts():
    content = POSTS_JS.read_text(encoding='utf-8')
    start = content.find('const seedPosts = () =>')
    if start == -1:
        raise RuntimeError('seedPosts start not found')
    end = content.find(']);', start)
    if end == -1:
        raise RuntimeError('seedPosts end not found')
    end = end + 3
    before = content[:start]
    after = content[end:]
    posts = parse_docx()
    seed_block = build_seed_posts(posts)
    POSTS_JS.write_text(before + seed_block + after, encoding='utf-8')


def build_mock_posts(posts):
    items = []
    for post in posts:
        year = post['year']
        content = json.dumps(post['content'], ensure_ascii=False)
        images = json.dumps(post['images'], ensure_ascii=False)
        item = (
            '    {\n'
            f'      _id: "seed-{year}",\n'
            f'      createdAt: new Date({year}, 0, 1).getTime(),\n'
            f'      content: {content},\n'
            f'      images: {images},\n'
            '      authorName,\n'
            '      authorAvatar,\n'
            '      likes: [],\n'
            '      comments: []\n'
            '    }'
        )
        items.append(item)
    return (
        'function buildMockPosts() {\n'
        f'  const authorName = "{AUTHOR_NAME}";\n'
        f'  const authorAvatar = "{AVATAR_PATH}";\n'
        '  return [\n'
        + ',\n'.join(items)
        + '\n  ];\n'
        '}\n'
    )


def replace_block(text, start_marker, end_marker, new_block, include_end=False):
    start = text.find(start_marker)
    if start == -1:
        raise RuntimeError(f'start marker not found: {start_marker}')
    end = text.find(end_marker, start)
    if end == -1:
        raise RuntimeError(f'end marker not found: {end_marker}')
    if include_end:
        end = end + len(end_marker)
    return text[:start] + new_block + text[end:]


def replace_build_mock_posts():
    content = TIMELINE_JS.read_text(encoding='utf-8')
    posts = parse_docx()
    block = build_mock_posts(posts)
    content = replace_block(content, 'function buildMockPosts()', 'Page({', block + '\n\n', include_end=False)
    TIMELINE_JS.write_text(content, encoding='utf-8')


def update_cover_data():
    content = TIMELINE_JS.read_text(encoding='utf-8')
    key = 'coverData:'
    idx = content.find(key)
    if idx == -1:
        raise RuntimeError('coverData not found')
    brace_start = content.find('{', idx)
    if brace_start == -1:
        raise RuntimeError('coverData brace not found')
    depth = 0
    end = None
    for i in range(brace_start, len(content)):
        if content[i] == '{':
            depth += 1
        elif content[i] == '}':
            depth -= 1
            if depth == 0:
                end = i
                break
    if end is None:
        raise RuntimeError('coverData block end not found')
    new_block = (
        'coverData: {\n'
        f'      backgroundImage: "{COVER_BG}",\n'
        f'      avatar: "{AVATAR_PATH}",\n'
        f'      nickname: "{AUTHOR_NAME}",\n'
        f'      signature: "{COVER_SIGNATURE}"\n'
        '    }'
    )
    content = content[:idx] + new_block + content[end+1:]
    TIMELINE_JS.write_text(content, encoding='utf-8')


def update_format_date():
    content = TIMELINE_JS.read_text(encoding='utf-8')
    start = content.find('formatDate(')
    if start == -1:
        raise RuntimeError('formatDate not found')
    brace_start = content.find('{', start)
    if brace_start == -1:
        raise RuntimeError('formatDate brace not found')
    depth = 0
    end = None
    for i in range(brace_start, len(content)):
        if content[i] == '{':
            depth += 1
        elif content[i] == '}':
            depth -= 1
            if depth == 0:
                end = i
                break
    if end is None:
        raise RuntimeError('formatDate end not found')
    new_func = (
        '  formatDate(dateObj) {\n'
        '    if (!dateObj || !(dateObj instanceof Date)) return "";\n'
        '    const year = dateObj.getFullYear();\n'
        '    const month = dateObj.getMonth() + 1;\n'
        '    const day = dateObj.getDate();\n'
        '    return `${year}年${month}月${day}日`;\n'
        '  }'
    )
    content = content[:start] + new_func + content[end+1:]
    TIMELINE_JS.write_text(content, encoding='utf-8')


def update_strings():
    content = POSTS_JS.read_text(encoding='utf-8')
    content = content.replace("'宀涙皯'", "'岛民'")
    POSTS_JS.write_text(content, encoding='utf-8')


def main():
    posts = parse_docx()
    write_json(posts)
    replace_seed_posts()
    replace_build_mock_posts()
    update_cover_data()
    update_format_date()
    update_strings()


if __name__ == '__main__':
    main()
