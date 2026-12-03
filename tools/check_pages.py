# 檢查 .pages.yml 是否符合 Pages CMS 3.0 的設定規則（依其原始碼 configuration-schema.ts 整理）。
# 用法：python3 tools/check_pages.py .pages.yml
import sys, yaml, re
cfg = yaml.safe_load(open(sys.argv[1], encoding='utf-8'))
errs = []
FIELD_KEYS = {'name','label','description','component','default','localized','fields','type','list','hidden','readonly','required','pattern','options','blocks','blockKey'}
TYPES = {'string','text','rich-text','number','boolean','select','image','file','date','object','block','code','reference','uuid'}
LIST_KEYS = {'min','max','collapsible'}
NAME = re.compile(r'^[a-zA-Z0-9_-]+$')
comps = cfg.get('components', {}) or {}
def field(f, path, is_comp=False):
    if not isinstance(f, dict): errs.append(f'{path}: not an object'); return
    extra = set(f) - FIELD_KEYS
    if extra: errs.append(f'{path}: unknown keys {extra}')
    if not is_comp and not NAME.match(str(f.get('name',''))): errs.append(f'{path}: bad/missing name')
    if ('type' in f) == ('component' in f): errs.append(f'{path}: needs exactly one of type/component')
    if 'type' in f and f['type'] not in TYPES: errs.append(f'{path}: unknown type {f["type"]}')
    if 'component' in f and f['component'] not in comps: errs.append(f'{path}: unknown component {f["component"]}')
    if f.get('type') == 'object' and 'fields' not in f: errs.append(f'{path}: object without fields')
    if 'label' in f and not (f['label'] is False or isinstance(f['label'], str)): errs.append(f'{path}: label must be string/false')
    l = f.get('list')
    if isinstance(l, dict) and set(l) - LIST_KEYS: errs.append(f'{path}: bad list keys')
    p = f.get('pattern')
    if p is not None:
        if f.get('type') not in ('string','text'): errs.append(f'{path}: pattern only on string/text')
        if isinstance(p, dict) and set(p) - {'regex','message'}: errs.append(f'{path}: bad pattern keys')
    for i, sub in enumerate(f.get('fields', []) or []): field(sub, f'{path}.fields[{i}]')
for k, c in comps.items():
    if not NAME.match(k): errs.append(f'components.{k}: bad key')
    field(c, f'components.{k}', is_comp=True)
CONTENT_KEYS = {'name','label','icon','description','type','path','large','create','operations','filename','exclude','view','format','delimiters','subfolders','fields','list','commit','actions'}
VIEW_KEYS = {'layout','foldersFirst','node','fields','primary','sort','search','default'}
for i, c in enumerate(cfg['content']):
    p = f'content[{i}]'
    if set(c) - CONTENT_KEYS: errs.append(f'{p}: unknown keys {set(c)-CONTENT_KEYS}')
    v = c.get('view')
    if v:
        if set(v) - VIEW_KEYS: errs.append(f'{p}.view: unknown keys {set(v)-VIEW_KEYS}')
        for k in ('fields','sort','search'):
            if k in v and not isinstance(v[k], list): errs.append(f'{p}.view.{k}: must be a list')
        if 'default' in v and set(v['default']) - {'search','sort','order'}: errs.append(f'{p}.view.default: bad keys')
    if c.get('format') not in (None,'yaml-frontmatter','json-frontmatter','toml-frontmatter','yaml','json','toml','datagrid','code','raw'): errs.append(f'{p}: bad format')
    for j, f in enumerate(c.get('fields', [])): field(f, f'{p}.fields[{j}]')
m = cfg.get('media')
if isinstance(m, dict) and set(m) - {'input','output','path','extensions','categories','rename','commit','name','label','icon','actions'}: errs.append('media: unknown keys')
print('\n'.join(errs) if errs else 'No problems found against the Pages CMS 3.0 rules')
