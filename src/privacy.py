"""契約智多星 2.0：Python 個資遮蔽練習。僅處理輸入文字，不傳送資料。"""
import re
import unicodedata
import argparse
from pathlib import Path

RULES = [
    ('id', '身分證字號', r'(?<![A-Za-z0-9])[A-Z][12][0-9]{8}(?![A-Za-z0-9])', 0, re.I),
    ('phone', '手機號碼', r'(?<!\d)(?:\+?886[- ]?9|09)\d{2}[- ]?\d{3}[- ]?\d{3}(?!\d)', 0, 0),
    ('email', '電子郵件', r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', 0, 0),
    ('birthday', '出生日期', r'((?:出生日期|出生年月日|生日)[ \t]*[:：][ \t]*)(?:民國[ \t]*)?\d{2,4}[ \t]*(?:年|[/.-])[ \t]*\d{1,2}[ \t]*(?:月|[/.-])[ \t]*\d{1,2}[ \t]*日?', 1, 0),
    ('account', '金融帳號', r'((?:銀行帳號|匯款帳號|金融帳號|帳戶號碼|信用卡號|帳號)[ \t]*[:：][ \t]*)(?:\d[ -]?){7,19}\d', 1, 0),
    ('name', '當事人姓名', r'((?:姓名|簽約人|承租人|聯絡人|甲方|乙方)[ \t]*[:：][ \t]*)[\u3400-\u9fffA-Za-z·・．]{2,24}(?=\s|[，。；、,;]|$)', 1, 0),
    ('address', '地址', r'((?:通訊地址|戶籍地址|住址|地址)[ \t]*[:：][ \t]*)[^\n\r；;，,]{3,100}', 1, 0),
    ('landline', '聯絡電話', r'((?:聯絡電話|電話|市話)[ \t]*[:：][ \t]*)\(?0\d{1,2}\)?[ -]?\d{3,4}[- ]?\d{3,4}(?:[ \t]*(?:#|分機)[ \t]*\d{1,6})?', 1, 0),
]

def redact(text):
    """回傳遮蔽後文字及各類型命中數；不判斷身分證有效性，結果需人工核對。"""
    text = unicodedata.normalize('NFKC', text)
    counts = {}
    for key, label, pattern, keep, flags in RULES:
        ignored = 0
        def replace(match):
            nonlocal ignored
            prefix = match.group(keep) if keep else ''
            marker = prefix + f'【{label}已遮蔽】'
            if keep and match.group(0) == marker:
                ignored += 1
            return marker
        text, count = re.subn(pattern, replace, text, flags=flags)
        counts[key] = count - ignored
    return {"text": text, "counts": counts, "total": sum(counts.values())}

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='本地文字個資遮蔽，僅供虛構資料測試')
    parser.add_argument('input', type=Path, help='UTF-8 文字檔')
    args = parser.parse_args()
    result = redact(args.input.read_text(encoding='utf-8'))
    print(result['text'])
    print('命中數：', result['total'], '（不代表全部個資都已辨識）')
