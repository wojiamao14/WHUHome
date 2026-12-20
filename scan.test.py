"""Offline regression tests for contest_scan (no network)."""
from datetime import date
import contest_scan as cs

TODAY = date(2026, 12, 19)


def kinds(text):
    out = []
    for item in cs.candidates(text, TODAY):
        label = cs.classify(item)
        if label:
            out.append((item['day'], label, item['quote']))
    return out


def main():
    # Full date and context must survive into the quote.
    rows = kinds('2027年4月15日：大赛官网报名截止 2027年4月30日前：各高校完成校赛')
    assert rows, rows
    day, kind, quote = rows[0]
    assert day == '2027-04-15' and kind == '报名截止', rows
    assert '2027年4月15日' in quote, quote
    assert not quote.startswith('7年'), quote

    # Clear signup deadline.
    rows = kinds('2026年12月18日 14:00 软件赛、电子赛 报名截止时间')
    assert rows[0][:2] == ('2026-12-18', '报名截止'), rows

    # Submission deadline stays submission.
    rows = kinds('2027年4月26日 视觉艺术设计赛：报名及作品提交截止时间')
    assert rows[0][:2] == ('2027-04-26', '作品提交'), rows

    # Fee payment is not a contest node.
    assert not kinds('2027年3月31日 报名费缴纳、缴费凭证上传截止'), kinds('2027年3月31日 报名费缴纳、缴费凭证上传截止')
    assert not kinds('2027年6月3日 指导老师系统确认材料提交'), kinds('2027年6月3日 指导老师系统确认材料提交')

    # Range mentions both ends.
    rows = kinds('2026年12月15日至2027年3月15日 报名 时间')
    got = {(d, k) for d, k, _ in rows}
    assert ('2026-12-15', '报名开始') in got and ('2027-03-15', '报名截止') in got, rows

    # Delayed deadline.
    rows = kinds('2027年1月10日 报名截止日期延长至 2027年1月20日')
    assert any(k == '延期截止' for _, k, _ in rows), rows

    # Publication date is not a contest node.
    assert not kinds('2026年12月1日 发布竞赛通知'), kinds('2026年12月1日 发布竞赛通知')

    assert not any(d=='2027-01-31' for d,_,_ in kinds('2027年1月15日，网络报名截止。2027年1月31日，研究综述和实验设计上传截止'))
    assert not any(d=='2027-04-30' for d,_,_ in kinds('2027年4月15日：大赛官网报名截止 2027年4月30日前：各高校完成校赛'))
    assert not kinds('初赛时间 2027年1月20日 报名要求另查')
    print('scan.test.py OK')


if __name__ == '__main__':
    main()
