/* ?demo 가짜 서버에 코이노비아 리포트(koinobia-report 001_report.sql) 답을 더한다. 교회, 사람, 글은 모두 지어낸 것이다.
   demo.js의 AdminDemo.rpc를 감싸서, 이 파일이 아는 함수만 대신 답하고 나머지는 그대로 넘긴다(?demo가 아니면 아무것도 하지 않는다).
   주소: ?demo(기본) ?demo=empty(의뢰 없음) ?demo=error(첫 리포트 호출만 실패) ?demo&noreport(SQL 없음) ?demo&noworker(일꾼 열쇠 없음)
   ?demo&oldworker(일꾼이 하루 전에 옴. 알림은 낮에만 보인다) ?demo&off(의뢰 받지 않음). 
   ?demo&lecturefail(강의 글 쓰기가 실패한 의뢰) ?demo&nopool(강의에서 이야기할 결과가 없음) ?demo&oldsql(강의 자료가 없던 옛 서버). 바꾼 것은 메모리에만 남는다. */
(function () {
  const D = window.AdminDemo;
  if (!D) return;
  const q = new URLSearchParams(location.search), mode = D.mode;
  const NAMES = ['list', 'get', 'add', 'accept', 'reject', 'paid', 'questions', 'close', 'extend', 'go', 'topic', 'texts', 'redo', 'pdf', 'send', 'lecture', 'cancel', 'delete', 'rows', 'retry', 'setting_get', 'setting_set'].map(n => 'admin_report_' + n);
  const Q = {"A": [{"id": "age", "type": "one", "title": "나이를 골라 주세요.", "opts": ["20~30대", "40~50대", "60대 이상"], "req": true}, {"id": "all", "type": "scale", "title": "우리 교회에 전체적으로 얼마나 만족하나요?", "ends": ["매우 불만족", "매우 만족"], "req": true}, {"id": "sat", "type": "grid", "title": "항목마다 얼마나 만족하나요?", "rows": ["예배", "설교", "교제", "교육 과정", "심방", "소통", "시설"], "ends": ["매우 불만족", "매우 만족"], "na": "겪어 보지 않음", "req": true}, {"id": "note", "type": "text", "title": "교회에 바라는 점을 적어 주세요."}, {"id": "need", "type": "need", "title": "지금 얼마나 하고 있는지, 얼마나 더 배우고 싶은지 골라 주세요.", "ends": ["거의 못 한다", "잘하고 있다", "배우고 싶지 않다", "매우 배우고 싶다"], "req": true, "rows": ["성경 전체의 줄거리 알기", "성경을 혼자 읽고 묵상하기", "기본 교리 알기", "기도하기", "일상에서 믿음으로 살기", "가정에서 신앙 전하기", "믿음에 대해 묻는 사람에게 답하기"]}, {"id": "way", "type": "many", "title": "어떤 방식이 편한가요? 여러 개를 고를 수 있습니다.", "opts": ["소모임", "강의", "혼자 읽기", "온라인"], "req": true}, {"id": "time", "type": "many", "title": "언제 모일 수 있나요? 여러 개를 고를 수 있습니다.", "opts": ["주일 예배 뒤", "평일 낮", "평일 저녁", "토요일"]}, {"id": "meet", "type": "one", "title": "소그룹에 얼마나 나오나요?", "opts": ["거의 매번", "가끔", "나오지 않는다"], "req": true}, {"id": "bible", "type": "one", "title": "지난 한 주에 혼자 성경을 읽은 날은 며칠인가요?", "opts": ["없다", "1~2일", "3~4일", "5일 이상"], "req": true}, {"id": "pray", "type": "one", "title": "지난 한 주에 혼자 기도한 날은 며칠인가요?", "opts": ["없다", "1~2일", "3~4일", "5일 이상"], "req": true}, {"id": "sure", "type": "one", "title": "나는 구원받은 하나님의 백성이라고 확신하나요?", "opts": ["그렇다", "잘 모르겠다", "아니다"], "req": true}, {"id": "why", "type": "text", "title": "그렇게 답한 까닭을 적어 주세요.", "when": {"id": "sure", "not": 0}}, {"id": "path", "type": "one", "title": "사람은 어떻게 구원을 받는다고 생각하나요?", "opts": ["예수님을 믿어서", "착하게 살아서", "믿음과 착한 행동을 둘 다 갖추어서", "잘 모르겠다"], "req": true}, {"id": "with", "type": "scale", "title": "일상에서 하나님이 함께하신다고 느끼나요?", "ends": ["전혀 느끼지 않는다", "자주 느낀다"], "req": true}, {"id": "talk", "type": "one", "title": "신앙의 고민을 이야기할 사람이 교회 안에 몇 명 있나요?", "opts": ["없다", "한 명", "두세 명", "네 명 이상"], "req": true}], "B": [{"id": "load", "type": "one", "title": "교회에서 맡은 일이 몇 가지인가요?", "opts": ["한 가지", "두 가지", "세 가지 이상"], "req": true}, {"id": "joy", "type": "scale", "title": "섬기면서 보람을 느끼나요?", "ends": ["전혀 느끼지 않는다", "매우 느낀다"], "req": true}, {"id": "burden", "type": "scale", "title": "맡은 일이 부담스러운가요?", "ends": ["전혀 부담스럽지 않다", "매우 부담스럽다"], "req": true}, {"id": "support", "type": "scale", "title": "맡은 일을 할 때 필요한 도움을 받고 있나요?", "ends": ["전혀 받지 못한다", "충분히 받는다"], "req": true}, {"id": "learn", "type": "scale", "title": "맡은 일을 하는 방법을 배웠나요?", "ends": ["전혀 배우지 못했다", "충분히 배웠다"], "req": true}, {"id": "hard", "type": "many", "title": "섬기면서 힘든 점을 모두 골라 주세요.", "opts": ["준비할 시간이 부족하다", "함께할 사람이 부족하다", "맡은 역할이 분명하지 않다", "가르칠 내용이 어렵다", "몸과 마음이 지쳤다", "그 밖의 것", "없다"], "none": 6, "req": true}, {"id": "help", "type": "many", "title": "필요한 도움을 모두 골라 주세요.", "opts": ["리더끼리 나누는 모임", "교재와 자료", "쉬는 기간", "가르치는 방법 교육", "교역자와 상담", "그 밖의 것", "없다"], "none": 6, "req": true}, {"id": "next", "type": "one", "title": "내년에도 지금 맡은 일을 계속하고 싶나요?", "opts": ["계속 섬기고 싶다", "아직 모르겠다", "쉬고 싶다"], "req": true}, {"id": "note", "type": "text", "title": "섬기면서 하고 싶었던 말을 적어 주세요."}], "C": [{"id": "route", "type": "one", "title": "교회에 어떻게 오게 되었나요?", "opts": ["가족이나 지인의 소개", "이사한 뒤 가까운 교회를 찾아서", "인터넷이나 유튜브", "그 밖의 길"], "req": true}, {"id": "stay", "type": "one", "title": "우리 교회에 온 지 얼마나 되었나요?", "opts": ["3개월 안", "3개월~1년", "1년 넘음"], "req": true}, {"id": "before", "type": "one", "title": "이 교회에 오기 전에는 어땠나요?", "opts": ["다른 교회에 다녔다", "쉬다가 다시 왔다", "교회가 처음이다"], "req": true}, {"id": "good", "type": "many", "title": "자리 잡는 데 도움이 된 것을 모두 골라 주세요.", "opts": ["먼저 말을 걸어 준 사람", "새가족 교육", "설교", "소그룹"]}, {"id": "diff", "type": "many", "title": "어려웠던 것을 모두 골라 주세요.", "opts": ["아는 사람이 없었다", "모임과 소식을 어디서 보는지 몰랐다", "소그룹에 어떻게 들어가는지 몰랐다", "교회에서 쓰는 말이 낯설었다", "그 밖의 것", "없다"], "none": 5, "req": true}, {"id": "group", "type": "one", "title": "소그룹에 들어갔나요?", "opts": ["들어갔다", "아직이다"], "req": true}, {"id": "know", "type": "one", "title": "우리 교회에서 이름을 알고 인사하는 사람은 몇 명인가요?", "opts": ["없다", "1~2명", "3~5명", "6명 이상"], "req": true}, {"id": "settle", "type": "scale", "title": "이제 교회가 편한가요?", "ends": ["전혀 그렇지 않다", "매우 그렇다"], "req": true}, {"id": "note", "type": "text", "title": "처음 왔을 때의 이야기를 적어 주세요."}], "dept": [{"id": "all", "type": "scale", "title": "우리 부서에 전체적으로 얼마나 만족하나요?", "ends": ["매우 불만족", "매우 만족"], "req": true}, {"id": "sat", "type": "grid", "title": "항목마다 얼마나 만족하나요?", "rows": ["설교", "찬양", "반 모임", "선생님", "친구 관계", "수련회"], "ends": ["매우 불만족", "매우 만족"], "na": "겪어 보지 않음", "req": true}, {"id": "fix", "type": "many", "title": "먼저 고치면 좋을 것을 두 가지까지 골라 주세요.", "opts": ["설교를 더 쉽게", "반 모임 시간을 더 길게", "처음 온 친구를 맞는 일", "시험 기간에 모임 줄이기", "찬양 곡 고르기"], "max": 2}, {"id": "note", "type": "text", "title": "우리 부서에 바라는 점을 적어 주세요."}, {"id": "edu", "type": "many", "title": "배우고 싶은 주제를 세 가지까지 골라 주세요.", "opts": ["진로와 하나님의 뜻", "의심과 질문", "성경 이야기의 흐름", "기도하는 방법", "친구에게 신앙을 말하는 법", "과학과 신앙", "이성 교제"], "max": 3}, {"id": "way", "type": "many", "title": "어떤 방식이 편한가요? 여러 개를 고를 수 있습니다.", "opts": ["반 모임에서 이야기하기", "질문을 받아 답해 주는 시간", "목사님 강의", "영상 보고 나누기"], "req": true}, {"id": "meet", "type": "one", "title": "반 모임에 얼마나 나오나요?", "opts": ["거의 매번", "가끔", "나오지 않는다"], "req": true}, {"id": "bible", "type": "one", "title": "지난 한 주에 혼자 성경을 읽은 날은 며칠인가요?", "opts": ["없다", "1~2일", "3~4일", "5일 이상"], "req": true}, {"id": "pray", "type": "one", "title": "지난 한 주에 혼자 기도한 날은 며칠인가요?", "opts": ["없다", "1~2일", "3~4일", "5일 이상"], "req": true}, {"id": "sure", "type": "one", "title": "나는 구원받은 하나님의 백성이라고 확신하나요?", "opts": ["그렇다", "잘 모르겠다", "아니다"], "req": true}, {"id": "path", "type": "one", "title": "사람은 어떻게 구원을 받는다고 생각하나요?", "opts": ["예수님을 믿어서", "착하게 살아서", "믿음과 착한 행동을 둘 다 갖추어서", "잘 모르겠다"], "req": true}, {"id": "talk", "type": "one", "title": "신앙의 고민을 이야기할 사람이 교회 안에 몇 명 있나요?", "opts": ["없다", "한 명", "두세 명", "네 명 이상"], "req": true}]};
  const FIELDS = [["card.0.num", "요약 1번 숫자", 8], ["card.0.text", "요약 1번 설명", 40], ["card.1.num", "요약 2번 숫자", 8], ["card.1.text", "요약 2번 설명", 40], ["card.2.num", "요약 3번 숫자", 8], ["card.2.text", "요약 3번 설명", 40], ["rec.0.do", "제안 1", 30], ["rec.0.why", "제안 1의 근거", 80], ["rec.1.do", "제안 2", 30], ["rec.1.why", "제안 2의 근거", 80], ["rec.2.do", "제안 3", 30], ["rec.2.why", "제안 3의 근거", 80], ["text.sat", "만족도 쪽의 해 볼 일", 180], ["text.ipa", "먼저 고칠 항목 쪽의 해 볼 일", 180], ["text.edu", "배우고 싶은 것 쪽의 해 볼 일", 180], ["text.meet", "소그룹과 이야기할 사람 쪽의 해 볼 일", 180], ["text.life", "성경과 기도 쪽의 해 볼 일", 180], ["text.faith", "구원의 확신 쪽의 해 볼 일", 180], ["text.mix", "함께 본 결과 쪽의 해 볼 일", 180], ["plan.0.do", "할 일 1", 22], ["plan.0.how", "할 일 1 방법", 36], ["plan.0.why", "할 일 1 근거", 36], ["plan.0.book", "할 일 1 교재", 24], ["plan.1.do", "할 일 2", 22], ["plan.1.how", "할 일 2 방법", 36], ["plan.1.why", "할 일 2 근거", 36], ["plan.1.book", "할 일 2 교재", 24], ["plan.2.do", "할 일 3", 22], ["plan.2.how", "할 일 3 방법", 36], ["plan.2.why", "할 일 3 근거", 36], ["plan.2.book", "할 일 3 교재", 24], ["plan.3.do", "할 일 4", 22], ["plan.3.how", "할 일 4 방법", 36], ["plan.3.why", "할 일 4 근거", 36], ["plan.3.book", "할 일 4 교재", 24], ["plan.4.do", "할 일 5", 22], ["plan.4.how", "할 일 5 방법", 36], ["plan.4.why", "할 일 5 근거", 36], ["plan.4.book", "할 일 5 교재", 24]];
  const TEXTS = {"text.sat": "- 먼저 고칠 것 정하기: 가장 많이 고른 ‘시험 기간에 모임 줄이기’부터 담당자가 함께 살펴봅니다.\n- 고친 것 알리기: 바꾼 내용을 주보와 단체방에 적습니다.", "text.ipa": "- 수련회부터 살피기: 담당자가 모여 고칠 것을 정합니다.\n- 바꾼 뒤 다시 묻기: 이름 없는 쪽지로 나아졌는지 묻습니다.", "text.edu": "- 의심과 질문 모임 열기: 가장 많이 고른 ‘질문을 받아 답해 주는 시간’ 방식으로 시작합니다.\n- 신청 받기: 주보와 단체방에 신청 방법을 알립니다.", "text.meet": "- 모임 안내하기: 모임마다 요일과 장소, 리더 연락처를 주보에 적습니다.\n- 상담 신청 받기: 교역자와 이야기할 시간을 누구나 신청하게 합니다.", "text.life": "- 함께 읽을 본문 정하기: 한 주에 읽을 곳을 주보에 적습니다.\n- 기도 짝 신청 받기: 원하는 사람끼리 둘씩 짝을 지어 줍니다.", "text.faith": "- 복음의 기초 다시 배우기: 가르칠 내용은 교역자가 정합니다.\n- 상담 시간 알리기: 누구나 신청할 수 있는 시간을 주보에 적습니다.", "text.mix": "- 의심과 질문 모임 열기: ‘질문을 받아 답해 주는 시간’ 방식으로 먼저 엽니다.\n- 다른 방식도 열어 두기: 모이기 어려운 사람에게 같은 내용을 따로 전합니다.", "card.0.num": "8명", "card.0.text": "수련회에 만족, 6개 항목 중 가장 적음", "card.1.num": "13명", "card.1.text": "의심과 질문, 배우고 싶은 주제 1위", "card.2.num": "14명", "card.2.text": "구원의 확신에 잘 모르겠다, 아니다", "rec.0.do": "수련회에서 고칠 것 정하기", "rec.0.why": "수련회에 만족한 사람은 8명입니다.", "rec.1.do": "의심과 질문 모임 열기", "rec.1.why": "배우고 싶은 주제에서 13명이 골랐습니다.", "rec.2.do": "복음의 기초 다시 가르치기", "rec.2.why": "구원을 확신하느냐는 물음에 14명이 잘 모르겠다거나 아니라고 답했습니다.", "plan.0.do": "수련회 살피기", "plan.0.how": "담당자와 함께 고칠 것을 정함", "plan.0.why": "수련회 만족 8명", "plan.0.book": "", "plan.1.do": "배움 모임 열기", "plan.1.how": "의심과 질문", "plan.1.why": "배우고 싶은 주제 1위 13명", "plan.1.book": "", "plan.2.do": "복음의 기초", "plan.2.how": "소그룹에서 함께 배움, 9회", "plan.2.why": "확신을 잘 모르겠다, 아니다 14명", "plan.2.book": "「복음」 9과"};
  const ROWS = [{"all": 2, "sat": [4, 2, 4, 3, 3, 2], "fix": [1, 3], "edu": [0, 1, 4], "way": [1, 2], "meet": 0, "bible": 2, "pray": 0, "sure": 1, "path": 1, "talk": 0}, {"all": 4, "sat": [5, 2, 4, 4, 4, 0], "fix": [2, 3], "note": "김철수 집사님이 늘 챙겨 주셔서 감사합니다.", "edu": [1, 2, 6], "way": [0, 1, 3], "meet": 1, "bible": 0, "pray": 0, "sure": 2, "path": 1, "talk": 0}, {"all": 4, "sat": [5, 0, 5, 5, 0, 4], "fix": [0, 3], "note": "의견을 누구에게 말해야 할지 모르겠습니다.", "edu": [0, 1, 4], "way": [0], "meet": 0, "bible": 1, "pray": 2, "sure": 0, "path": 2, "talk": 2}, {"all": 4, "sat": [5, 5, 5, 3, 5, 3], "fix": [0, 1], "edu": [1, 2, 3], "way": [1], "meet": 0, "bible": 2, "pray": 0, "sure": 0, "path": 1, "talk": 0}, {"all": 5, "sat": [4, 4, 5, 5, 5, 0], "fix": [1, 2], "note": "김철수 집사님이 늘 챙겨 주셔서 감사합니다.", "edu": [1, 2, 3], "way": [2], "meet": 2, "bible": 2, "pray": 0, "sure": 0, "path": 1, "talk": 3}, {"all": 5, "sat": [5, 5, 5, 5, 4, 4], "fix": [0, 2], "edu": [2, 4, 6], "way": [1], "meet": 2, "bible": 0, "pray": 0, "sure": 2, "path": 1, "talk": 2}, {"all": 4, "sat": [4, 5, 4, 4, 4, 3], "fix": [2, 3], "edu": [1, 4, 6], "way": [1, 2], "meet": 0, "bible": 0, "pray": 1, "sure": 0, "path": 1, "talk": 3}, {"all": 2, "sat": [3, 4, 3, 2, 3, 0], "fix": [0, 3], "edu": [0, 1, 6], "way": [0], "meet": 0, "bible": 0, "pray": 1, "sure": 0, "path": 0, "talk": 2}, {"all": 4, "sat": [5, 5, 3, 5, 4, 2], "fix": [2, 4], "edu": [3, 4, 6], "way": [1, 2], "meet": 1, "bible": 3, "pray": 3, "sure": 1, "path": 0, "talk": 3}, {"all": 4, "sat": [4, 4, 3, 3, 4, 4], "fix": [1, 2], "edu": [2, 3, 6], "way": [0, 1], "meet": 0, "bible": 1, "pray": 0, "sure": 1, "path": 1, "talk": 0}, {"all": 4, "sat": [3, 0, 3, 5, 3, 4], "fix": [2, 3], "edu": [3, 4, 5], "way": [2, 3], "meet": 0, "bible": 2, "pray": 1, "sure": 1, "path": 0, "talk": 0}, {"all": 2, "sat": [4, 4, 4, 4, 3, 2], "fix": [3, 4], "edu": [1, 5, 6], "way": [1, 3], "meet": 0, "bible": 2, "pray": 1, "sure": 1, "path": 1, "talk": 0}, {"all": 5, "sat": [5, 3, 4, 4, 4, 4], "fix": [2, 3], "edu": [3, 5, 6], "way": [0, 2], "meet": 2, "bible": 2, "pray": 0, "sure": 0, "path": 3, "talk": 0}, {"all": 3, "sat": [4, 0, 0, 4, 0, 0], "fix": [0, 4], "edu": [0, 1, 4], "way": [0, 1], "meet": 2, "bible": 0, "pray": 0, "sure": 1, "path": 0, "talk": 1}, {"all": 3, "sat": [2, 3, 3, 4, 0, 0], "fix": [2, 3], "edu": [0, 1, 6], "way": [1, 3], "meet": 0, "bible": 1, "pray": 0, "sure": 2, "path": 1, "talk": 0}, {"all": 4, "sat": [4, 4, 4, 0, 3, 3], "fix": [3, 4], "note": "의견을 누구에게 말해야 할지 모르겠습니다.", "edu": [2, 4, 6], "way": [2], "meet": 0, "bible": 0, "pray": 1, "sure": 2, "path": 0, "talk": 0}, {"all": 4, "sat": [4, 4, 4, 2, 3, 2], "fix": [3, 4], "note": "김철수 집사님이 늘 챙겨 주셔서 감사합니다.", "edu": [0, 1, 5], "way": [1], "meet": 0, "bible": 1, "pray": 0, "sure": 2, "path": 2, "talk": 1}, {"all": 5, "sat": [5, 4, 0, 0, 3, 4], "fix": [2, 4], "edu": [1, 5, 6], "way": [0], "meet": 1, "bible": 3, "pray": 2, "sure": 1, "path": 0, "talk": 0}, {"all": 5, "sat": [5, 5, 4, 0, 4, 3], "fix": [3, 4], "note": "교회 소식을 한곳에서 보고 싶습니다.", "edu": [4, 5, 6], "way": [0, 1, 2], "meet": 1, "bible": 3, "pray": 0, "sure": 0, "path": 0, "talk": 1}, {"all": 4, "sat": [4, 0, 0, 4, 0, 3], "fix": [0, 2], "edu": [0, 1, 4], "way": [2, 3], "meet": 1, "bible": 1, "pray": 1, "sure": 0, "path": 1, "talk": 2}, {"all": 5, "sat": [4, 5, 0, 3, 0, 4], "fix": [0, 1], "edu": [0, 3, 5], "way": [2], "meet": 0, "bible": 2, "pray": 2, "sure": 2, "path": 3, "talk": 0}, {"all": 4, "sat": [3, 4, 3, 0, 0, 0], "fix": [0, 4], "edu": [0, 2, 3], "way": [1, 2, 3], "meet": 1, "bible": 0, "pray": 0, "sure": 1, "path": 2, "talk": 0}, {"all": 5, "sat": [5, 4, 5, 0, 0, 4], "fix": [1, 4], "edu": [0, 2, 4], "way": [2], "meet": 0, "bible": 1, "pray": 0, "sure": 0, "path": 0, "talk": 1}, {"all": 4, "sat": [4, 4, 4, 4, 4, 3], "fix": [1, 3], "edu": [2, 3, 5], "way": [0, 1, 2], "meet": 0, "bible": 2, "pray": 0, "sure": 0, "path": 0, "talk": 3}];
  const PDF = 'JVBERi0xLjQKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PgplbmRvYmoKMyAwIG9iago8PC9UeXBlL1BhZ2UvUGFyZW50IDIgMCBSL01lZGlhQm94WzAgMCAzMDAgMjAwXS9SZXNvdXJjZXM8PC9Gb250PDwvRjEgNCAwIFI+Pj4+L0NvbnRlbnRzIDUgMCBSPj4KZW5kb2JqCjQgMCBvYmoKPDwvVHlwZS9Gb250L1N1YnR5cGUvVHlwZTEvQmFzZUZvbnQvSGVsdmV0aWNhPj4KZW5kb2JqCjUgMCBvYmoKPDwvTGVuZ3RoIDQyPj4Kc3RyZWFtCkJUIC9GMSAxOCBUZiA2MCAxMDAgVGQgKERFTU8gUkVQT1JUKSBUaiBFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU0IDAwMDAwIG4gCjAwMDAwMDAxMDUgMDAwMDAgbiAKMDAwMDAwMDIxNyAwMDAwMCBuIAowMDAwMDAwMjgwIDAwMDAwIG4gCnRyYWlsZXIKPDwvU2l6ZSA2L1Jvb3QgMSAwIFI+PgpzdGFydHhyZWYKMzcwCiUlRU9GCg==';
  Q.T = [{ id: 'hard', type: 'many', title: '지난 한 달, 반에서 가장 어려웠던 순간은 언제였나요? 두 개까지 골라 주세요.', opts: ['지난주에 배운 것을 물으면 기억하지 못한다', '질문해도 대답이 없다', '준비한 공과가 시간에 맞지 않는다', '이야기하는 동안 떠든다', '없다'], max: 2, none: 4, req: true },
    { id: 'time', type: 'one', title: '교사 교육에 한 번에 얼마나 시간을 낼 수 있나요?', opts: ['30분', '1시간', '1시간 넘게', '내기 어렵다'], req: true }];
  Q.L = JSON.parse(JSON.stringify(Q.T));
  Q.L[0].title = '지난 한 달, 소그룹 모임에서 가장 어려웠던 순간은 언제였나요? 두 개까지 골라 주세요.'; Q.L[0].opts = ['물어도 대답이 없다', '한 사람이 오래 말한다', '답하기 어려운 질문을 받는다', '힘든 일을 겪는 사람을 돕기 어렵다', '없다'];
  Q.P = [{ id: 'dept', type: 'one', title: '한 아이를 떠올리며 답해 주세요. 그 아이는 어디에 속하나요?', opts: ['초등학교에 들어가기 전', '초등학생', '중학생이나 고등학생', '스무 살이 넘었다'], req: true }, { id: 'area', type: 'many', title: '요즘 가장 어려운 것은 어느 쪽인가요? 두 개까지 골라 주세요.', opts: ['아이와 이야기하는 일', '아이의 생활을 돕는 일', '집에서 신앙을 나누는 일', '부모인 나 자신', '어려운 것이 없다'], max: 2, none: 4, req: true }];
  Q.M = [{ id: 'dept', type: 'one', title: '지금 살림은 어디에 가장 가까운가요?', opts: ['혼자 꾸리거나 이제 시작한 청년의 살림', '아이를 키우는 가정의 살림', '은퇴를 앞두었거나 은퇴한 뒤의 살림', '그 밖의 살림'], req: true }, { id: 'area', type: 'many', title: '요즘 살림에서 가장 어려운 것은 어느 쪽인가요? 두 개까지 골라 주세요.', opts: ['돈을 쓰는 일', '함께 쓰고 드리는 일', '빌리고 갚는 일', '모으고 지키는 일', '어려운 것이 없다'], max: 2, none: 4, req: true }];
  Q.W = [{ id: 'dept', type: 'one', title: '상대와 의논하지 말고 따로 답해 주세요. 지금 어디에 해당하나요?', opts: ['결혼을 준비하고 있다', '결혼한 지 3년이 되지 않았다', '결혼한 지 3년이 넘었다'], req: true }, { id: 'area', type: 'many', title: '둘이 지내며 가장 어려운 것은 어느 쪽인가요? 두 개까지 골라 주세요.', opts: ['둘이 이야기하는 일', '둘이 살림하는 일', '양가와 지내는 일', '함께 신앙생활 하는 일', '어려운 것이 없다'], max: 2, none: 4, req: true }];
  const setting = {"bank": "시험은행 000-00-000000 견본", "reply_to": "", "accepting": "on", "pilot": "3", "t_accepting": "off", "t_pilot": "10", "l_accepting": "off", "l_pilot": "10", "p_accepting": "off", "p_pilot": "10", "m_accepting": "off", "m_pilot": "10", "w_accepting": "off", "w_pilot": "10"};
  const FLAGS = [{"id": "", "kind": "AI", "note": "AI 열쇠가 없어요. 숫자만 옮긴 기본 문장으로 채웠어요. 직접 고치거나 [다시 만들기]를 눌러 주세요."}, {"id": "rec.0.do", "kind": "표현", "note": "쓰지 않기로 한 표현이에요: 단순히"}, {"id": "text.sat", "kind": "숫자", "note": "합계표에 없는 숫자예요: 12명"}];
  if (q.has('off')) setting.accepting = 'off';
  const bad = m => Object.assign(new Error('bad: ' + m), { message: 'bad: ' + m, code: 'P0001', status: 400 });
  const iso = dayAgo => new Date(Date.now() - (dayAgo || 0) * 864e5).toISOString();
  const kday = plus => new Date(Date.now() + 9 * 36e5 + (plus || 0) * 864e5).toISOString().slice(0, 10);
  const copy = v => JSON.parse(JSON.stringify(v));
  const PRICE = { dept: 9900, A: 19900, B: 9900, C: 9900, all: 29900, T: 19900, L: 19900, P: 19900, M: 19900, W: 19900 };
  const kindsOf = p => (p === 'all' ? ['A', 'B', 'C'] : [p]);
  let nextNo = 19, oneError = mode === 'error';

  const order = (no, church, status, extra) => Object.assign({
    id: 'demo-order-' + no, no, church, name: '담당자 ' + no, email: 'contact' + no + '@example.com', phone: '010-0000-00' + String(no).padStart(2, '0'),
    product: 'dept', audience: 'youth', dept: '고등부', expected: { dept: 24 }, want: null, memo: '', lecture: false, price: 9900, days: 14, status, token: 'demo' + no,
    code: null, paid: null, church_ok: null, church_note: '', opened: null, close_on: null, closed: null, sent: null, purged: null, trimmed: null, created: iso(Math.max(0, 12 - no)), surveys: [], job: null
  }, extra);
  const survey = (o, kind, n, skip) => ({ id: 'demo-s' + o.no + '-' + kind, kind, small: (o.expected[kind] || 0) < 30, n, skip: !!skip, ver: 2, edited: false });
  const makeSurveys = (o, ns) => {
    o.surveys = kindsOf(o.product).map(k => survey(o, k, ns ? ns[k] || 0 : 0));
    o.questions = {};
    o.surveys.forEach(s => { o.questions[s.kind] = copy(Q[s.kind]); });
  };
  const job = (kind, left, state, note) => ({ kind, state: state || 'wait', note: note || '', at: iso(0), left: left == null ? 1 : left });
  const result = rev => ({ stats: { fields: FIELDS }, texts: copy(TEXTS), flags: copy(FLAGS), rev, pdf_rev: rev, pages: 11, updated: iso(0), lecture_ok: true, lecture: null });

  const TP = { T: ['wait', 'recall', 'focus', 'plan'], L: ['open', 'share', 'seek', 'care'], P: ['talk', 'calm', 'phone', 'altar'], M: ['flow', 'home', 'give', 'save'], W: ['hope', 'mend', 'purse', 'folks'] }, semOf = o => !!TP[o.product];
  const kit = o => { const k = o.kit || {}, L = o.product === 'L', first = k.topic || TP[o.product][0], n = o.surveys.length && !o.surveys[0].skip ? o.surveys[0].n : 0;
    return { stats: { T: { n, topic: first, minutes: k.minutes || 60, why: k.topic ? 'chosen' : n ? 'answers' : 'default', hard: !n ? [] : o.product === 'W' ? [['집안일을 누가 할지 자꾸 부딪힌다', 7], ['다투고 나면 말을 안 하게 된다', 5]] : o.product === 'M' ? [['돈이 어디로 갔는지 모르겠다', 7], ['가족과 돈 이야기를 하면 다툰다', 5]] : o.product === 'P' ? [['물어도 짧게만 대답한다', 7], ['휴대폰 때문에 자주 다툰다', 5]] : L ? [['물어도 대답이 없다', 7], ['한 사람이 오래 말한다', 5]] : [['질문해도 대답이 없다', 8], ['지난주에 배운 것을 물으면 기억하지 못한다', 5]], want: n && !'PMW'.includes(o.product) ? [['준비할 시간', 7], ['방법을 배우는 것', 4]] : [], good: n ? [[o.product === 'W' ? '함께 웃는 일이 많다' : o.product === 'M' ? '꼭 필요한 것부터 쓴다' : o.product === 'P' ? '함께 밥을 먹는다' : L ? '모임원이 꾸준히 온다' : '아이들이 반갑게 온다', 9]] : [], time: n && !'PMW'.includes(o.product) ? [['1시간', 8]] : [], ...(k.pack ? { pack: [first].concat(TP[o.product].filter(x => x !== first)) } : {}) } },
      texts: {}, flags: o.product === 'W' ? [{ id: '', kind: '읽기', note: '결혼 세미나는 목회자나 상담을 공부한 분이 대본을 읽은 뒤에만 보내 주세요.' }] : n && !'PM'.includes(o.product) ? [{ id: '', kind: '답', note: (L ? '리더' : '선생님') + '들은 방법을 배우는 것보다 ‘준비할 시간’이 필요하다고 더 많이 답했어요. 메일에도 이 말을 적어 보내요.' }] : [], rev: 1, pdf_rev: 1, pages: k.pack ? 41 : 9, updated: iso(0), lecture_ok: false, lecture: null }; };

  const items = mode === 'empty' ? [] : (() => {
    const all = { product: 'all', audience: '', dept: '', price: 29900, expected: { A: 90, B: 30, C: 15 } };
    const o9 = order(9, '새벽별교회', 'new', { audience: 'young', dept: '청년부', expected: { dept: 45 }, job: null });
    const o8 = order(8, '언덕교회', 'accepted', Object.assign({}, all, { church_note: '반 모임 대신 구역 모임이라고 써 주세요.', memo: '봄에 결과를 나누고 싶습니다.', lecture: true, slip: true }));
    makeSurveys(o8);
    const o7 = order(7, '시냇가교회', 'open', { price: 0, paid: iso(9), church_ok: iso(9), opened: iso(9), close_on: kday(5) });
    makeSurveys(o7, { dept: 18 });
    const o6 = order(6, '들꽃교회', 'few', Object.assign({}, all, { paid: iso(25), church_ok: iso(24), opened: iso(24), close_on: kday(-1), closed: iso(1) }));
    makeSurveys(o6, { A: 34, B: 7, C: 4 });
    const o5 = order(5, '큰나무교회', 'closed', { audience: 'adult', dept: '장년부', expected: { dept: 40 }, paid: iso(20), church_ok: iso(19), opened: iso(19), close_on: kday(-2), closed: iso(2), job: job('analyze', 0, 'fail', '알 수 없는 오류예요(TimeoutError).') });
    makeSurveys(o5, { dept: 31 });
    const o4 = order(4, '푸른숲교회', 'draft', { price: 0, paid: iso(30), church_ok: iso(29), opened: iso(29), close_on: kday(-10), closed: iso(10) });
    makeSurveys(o4, { dept: 24 });
    o4.result = result(1);
    const o3 = order(3, '바닷길교회', 'sent', { audience: 'young', dept: '청년부', expected: { dept: 30 }, paid: iso(40), church_ok: iso(39), opened: iso(39), close_on: kday(-12), closed: iso(12), sent: iso(3) });
    makeSurveys(o3, { dept: 26 });
    o3.result = result(1);
    const o2 = order(2, '옹달샘교회', 'rejected', { product: 'C', audience: '', dept: '', expected: { C: 12 },
      reject_note: '원하시는 날짜에 맞추어 설문을 준비하기 어렵습니다.' });
    const o1 = order(1, '산마루교회', 'cancelled', { product: 'B', audience: '', dept: '', expected: { B: 20 } });
    makeSurveys(o1);
    [o3, o4, o5, o6, o7, o8, o1].forEach((o, i) => { o.code = 'K00' + (i + 1) + '-1'; });
    // 강의 자료를 이미 만든 의뢰, 13개월이 지나 보고서를 지운 의뢰
    const o10 = order(10, '솔바람교회', 'sent', { audience: 'young', dept: '청년부', expected: { dept: 25 }, lecture: true, paid: iso(50), church_ok: iso(49), opened: iso(49), close_on: kday(-20), closed: iso(20), sent: iso(15), created: iso(55),
      job: q.has('lecturefail') ? job('lecture', 0, 'fail', '알 수 없는 오류예요(TimeoutError).') : null });
    makeSurveys(o10, { dept: 22 });
    o10.result = Object.assign(result(1), { lecture: { at: iso(10), rev: 1, left: [] } });
    const o11 = order(11, '큰바위교회', 'sent', { name: '', email: '', phone: '', paid: iso(430), church_ok: iso(429), opened: iso(429), close_on: kday(-410), closed: iso(410), sent: iso(405), purged: iso(375), trimmed: iso(10), created: iso(440) });
    makeSurveys(o11, { dept: 20 });
    o11.result = { stats: {}, texts: {}, flags: [], rev: 1, pdf_rev: null, pages: null, updated: iso(405), lecture_ok: true, lecture: null };
    o10.code = 'K009-1'; o11.code = 'K010-1';
    const T = { product: 'T', audience: '', dept: '교회학교', price: 0, pilot: true, paid: iso(8), church_ok: iso(8), opened: iso(8), close_on: kday(-1), closed: iso(1) };
    const t12 = order(12, '은하수교회', 'new', { product: 'T', audience: '', dept: '유초등부', price: 0, expected: { T: 6 }, kit: { topic: 'wait', minutes: 30 } });
    const t13 = order(13, '느티나무교회', 'few', Object.assign({}, T, { expected: { T: 12 } })); makeSurveys(t13, { T: 6 });
    const t14 = order(14, '고운빛교회', 'draft', Object.assign({}, T, { expected: { T: 16 } })); makeSurveys(t14, { T: 14 }); t14.result = kit(t14);
    const l15 = order(15, '푸른언덕교회', 'new', { product: 'L', audience: '', dept: '소그룹', price: 49900, expected: { L: 14 }, kit: { pack: true } });
    const l16 = order(16, '한마음교회', 'draft', Object.assign({}, T, { product: 'L', dept: '구역', expected: { L: 15 }, kit: { pack: true } })); makeSurveys(l16, { L: 12 }); l16.result = kit(l16);
    const l17 = order(17, '샘솟는교회', 'few', Object.assign({}, T, { product: 'L', dept: '목장', expected: { L: 11 } })); makeSurveys(l17, { L: 5 });
    const p20 = order(20, '들꽃교회', 'draft', Object.assign({}, T, { product: 'P', dept: '부모 모임', expected: { P: 14 } })); makeSurveys(p20, { P: 11 }); p20.result = kit(p20); p20.code = 'K017-1';
    const p21 = order(21, '새벽별교회', 'draft', Object.assign({}, T, { product: 'M', dept: '살림 모임', expected: { M: 14 } })); makeSurveys(p21, { M: 11 }); p21.result = kit(p21); p21.code = 'K018-1';
    const p22 = order(22, '물댄교회', 'draft', Object.assign({}, T, { product: 'W', dept: '신혼부부 모임', expected: { W: 14 }, kit: { pack: true } })); makeSurveys(p22, { W: 12 }); p22.result = kit(p22); p22.code = 'K019-1';
    const SUMS = [{ title: '세미나에서 정한 것을 한 달 동안 해 보셨나요?', rows: [['여러 번 해 보았다', 5], ['한두 번 해 보았다', 6], ['아직 해 보지 못했다', null], ['세미나에 오지 못했다', null]] }, { title: '무엇이 달라졌나요? 두 개까지 골라 주세요.', rows: [['아이들이 말을 더 많이 한다', 7], ['공과를 준비하기가 쉬워졌다', 4], ['아직 달라진 것이 없다', null]] }];
    const t18 = order(18, '단비교회', 'sent', Object.assign({}, T, { sent: iso(40), expected: { T: 14 }, after: { state: 'closed', asked: true, n: 12, sums: SUMS, say: '선생님들이 질문을 하나씩 준비해 옵니다. 아이들이 먼저 말을 꺼냅니다.', say_ok: true, say_named: false } })); makeSurveys(t18, { T: 13 }); t18.result = kit(t18);
    const t19 = order(19, '너른들교회', 'sent', Object.assign({}, T, { sent: iso(3), expected: { T: 12 }, after: { state: 'wait', due: kday(20), n: 0 } })); makeSurveys(t19, { T: 11 }); t19.result = kit(t19);
    t18.code = 'K015-1'; t19.code = 'K016-1';
    l16.code = 'K013-1'; l17.code = 'K014-1';
    t13.code = 'K011-1'; t14.code = 'K012-1';
    return [p22, p21, p20, t19, t18, l17, l16, l15, t14, t13, t12, o11, o10, o9, o8, o7, o6, o5, o4, o3, o2, o1];
  })();

  // 교회 관리 번호: 수락된 의뢰에서 만들고, 새벽별교회(예전에 청년부가 의뢰)를 하나 더 둔다
  const churches = items.filter(o => o.code).map(o => ({ id: 'demo-church-' + +o.code.slice(1, 4), no: +o.code.slice(1, 4), name: o.church, dept: o.dept, last: o.created, seq: 1, email: o.email }));
  if (items.length) churches.push({ id: 'demo-church-8', no: 8, name: '새벽별교회', dept: '청년부', last: iso(200), seq: 1, email: 'old8@example.com' });
  const codeOf = c => 'K' + String(c.no).padStart(3, '0');
  const flat = v => String(v).replace(/ /g, '');
  const churchList = o => churches
    .map(c => ({ id: c.id, no: c.no, code: codeOf(c), name: c.name, next: c.seq + 1, last: c.last, dept: c.dept, same: flat(c.name) === flat(o.church) || String(c.email).toLowerCase() === String(o.email).toLowerCase() }))
    .sort((x, y) => (y.same - x.same) || (y.no - x.no))
    .map(c => { delete c.no; return c; });

  const row = o => { const r = copy(o); delete r.questions; delete r.result; return r; };
  const full = o => {
    const r = Object.assign(row(o), o.status === 'new' ? { churches: churchList(o) } : {}, {
    questions: o.questions ? copy(o.questions) : null,
    links: o.status === 'open' ? o.surveys.reduce((m, s) => { m[s.kind] = 'demo-link-' + s.id; return m; }, {}) : null,
    result: o.result ? copy(o.result) : null
    });
    if (r.result && q.has('nopool')) Object.assign(r.result, { lecture_ok: false, lecture: null });
    if (r.result && q.has('oldsql')) { delete r.result.lecture_ok; delete r.result.lecture; }
    return r;
  };
  const find = id => { const o = items.find(x => x.id === id); if (!o) throw bad('의뢰를 찾지 못했어요.'); return o; };
  const bySurvey = id => {
    for (const o of items) { const s = o.surveys.find(x => x.id === id); if (s) return { o, s }; }
    throw bad('설문을 찾지 못했어요.');
  };

  // 일꾼 흉내: 상세를 받을 때마다 남은 차례를 줄이고, 0이면 끝낸다
  function work(o) {
    const j = o.job;
    if (!j || j.state !== 'wait') return;
    if (j.left > 0) { j.left--; return; }
    o.job = null;
    if (j.kind === 'render' && o.result) o.result.pdf_rev = o.result.rev;
    if (j.kind === 'mail_send') { o.status = 'sent'; o.sent = iso(0); }
    if (j.kind === 'analyze') { o.status = 'draft'; o.result = semOf(o) ? kit(o) : result((o.result ? o.result.rev : 0) + 1); }
    if (j.kind === 'lecture' && o.result) { o.result.lecture = { at: iso(0), rev: o.result.rev, left: [] }; o.job = job('mail_lecture'); }
  }
  function tryOpen(o) {
    if (o.status === 'accepted' && o.paid && !o.surveys.length) { o.status = 'closed'; o.closed = iso(0); o.job = job('analyze'); return; }
    if (o.status === 'accepted' && o.paid && o.church_ok) { o.status = 'open'; o.opened = iso(0); o.close_on = kday(o.days); o.job = job('mail_open'); }
  }
  function close(o) {
    const short = o.surveys.some(s => s.n < 10);
    o.status = short ? 'few' : 'closed'; o.closed = iso(0); o.job = job(short ? 'mail_few' : 'analyze');
  }
  // 설문마다 답 다섯 건을 지어낸다
  const fake = qs => Array.from({ length: 5 }, (_, i) => qs.reduce((a, it) => {
    const rows = it.rows || [];
    a[it.id] = it.type === 'one' ? i % it.opts.length : it.type === 'many' ? [i % it.opts.length] : it.type === 'scale' ? 1 + (i + 2) % 5
      : it.type === 'grid' ? rows.map((_, j) => it.na && j === rows.length - 1 ? 0 : 1 + (i + j) % 5) : it.type === 'need' ? rows.map((_, j) => [1 + (i + j) % 4, 2 + (i + j) % 4]) : '지어낸 의견입니다.';
    return a;
  }, {}));

  function answer(name, a) {
    if (q.has('noreport')) throw Object.assign(new Error('not found'), { message: 'not found', code: 'PGRST202', status: 404 });
    const fn = name.slice('admin_report_'.length);
    if (fn === 'list') {
      return { items: items.map(row), accepting: setting.accepting === 'on', t_accepting: setting.t_accepting === 'on', l_accepting: setting.l_accepting === 'on', fields: { T: setting.t_accepting === 'on', L: setting.l_accepting === 'on', P: setting.p_accepting === 'on', M: setting.m_accepting === 'on', W: setting.w_accepting === 'on' }, worker_key: !q.has('noworker'),
        worker_seen: q.has('noworker') ? null : q.has('oldworker') ? iso(1) : iso(0) };
    }
    if (fn === 'setting_get') return copy(setting);
    if (fn === 'setting_set') { setting[a.p_key] = String(a.p_value || '').trim(); return copy(setting); }
    if (fn === 'add') {
      const p = a.p || {};
      if (!String(p.church || '').trim()) throw bad('교회 이름을 적어 주세요.');
      if (semOf(p) ? !(p.expected[p.product] >= 10 || ((p.topic || p.pack) && p.minutes)) : kindsOf(p.product).some(k => !((p.expected || {})[k] >= 10))) throw bad('답할 사람이 10명 이상이어야 보고서를 만들 수 있어요.');
      const no = ++nextNo;
      const o = order(no, p.church, 'new', { name: p.name, email: p.email, phone: p.phone, product: p.product, audience: p.audience, dept: p.dept || (p.product === 'dept' ? '교회 전체' : ''),
        expected: copy(p.expected), want: p.want || null, memo: p.memo, lecture: !!p.lecture, price: p.pack ? 49900 : PRICE[p.product], created: iso(0), kit: semOf(p) ? Object.assign({}, p.pack ? { pack: true } : {}, p.topic ? { topic: p.topic } : {}, p.minutes ? { minutes: +p.minutes } : {}) : {} });
      items.unshift(o);
      return row(o);
    }
    if (fn === 'rows') {
      const { o, s } = bySurvey(a.p_survey);
      if (!o.closed) throw bad('설문을 닫은 뒤에 볼 수 있어요.');
      return s.kind === 'dept' ? { questions: copy(Q.dept), rows: copy(ROWS) } : { questions: copy(o.questions[s.kind]), rows: fake(o.questions[s.kind]) };
    }
    if (fn === 'questions') {
      const { o, s } = bySurvey(a.p_survey);
      const shape = list => JSON.stringify(list.map(x => [x.id, x.type, x.max, (x.opts || []).length, (x.rows || []).length, (x.ends || []).length]));
      if (o.status !== 'accepted') throw bad('설문을 연 뒤에는 문항을 고칠 수 없어요.');
      if (shape(a.p_questions) !== shape(o.questions[s.kind])) throw bad('문항의 글만 고칠 수 있어요.');
      if (JSON.stringify(a.p_questions) !== JSON.stringify(o.questions[s.kind])) s.edited = true;
      o.questions[s.kind] = copy(a.p_questions); o.church_ok = null; o.job = job('mail_accept');
      return full(o);
    }
    const o = find(a.p_id);
    if (fn === 'get') { work(o); return full(o); }
    if (fn === 'pdf') {
      if (!o.result) throw bad('아직 PDF가 없어요.');
      return { pdf: PDF, pages: 11, fresh: o.result.pdf_rev === o.result.rev };
    }
    if (fn === 'delete') {
      if (o.status === 'open' || o.status === 'closed') throw bad('설문을 하는 동안에는 지울 수 없어요. 먼저 취소해 주세요.');
      if (String(a.p_church || '').trim() !== o.church) throw bad('교회 이름이 달라요.');
      items.splice(items.indexOf(o), 1);
      return { ok: true };
    }
    if (fn === 'texts') {
      if (!o.result) throw bad('아직 해설이 없어요.');
      if (a.p_rev !== o.result.rev) throw bad('다른 곳에서 먼저 고쳤어요. 다시 열어 주세요.');
      o.result.texts = copy(a.p_texts); o.result.rev++; o.job = job('render', 0);
      return full(o);
    }
    if (fn === 'after') { const o = find(a.p_id); o.after = a.p_due ? a.p_due <= kday(0) ? { state: 'open', asked: true, n: 0, close_on: kday(14) } : { state: 'wait', due: a.p_due, n: 0 } : { state: 'off', n: 0 }; return full(o); }
    if (fn === 'lecture') {
      if (o.status !== 'sent') throw bad('보고서를 보낸 뒤에 만들 수 있어요.');
      if (o.trimmed) throw bad('13개월이 지나 보고서를 지웠어요.');
      if (!o.result || !o.result.lecture_ok) throw bad('응답이 적거나 예전에 만든 보고서라 강의에서 이야기할 결과가 없어요.');
      if (o.job && (o.job.kind === 'lecture' || o.job.kind === 'mail_lecture') && o.job.state !== 'fail') throw bad('이미 만들고 있어요.');
      o.job = job(!o.result.lecture || a.p_new ? 'lecture' : 'mail_lecture');
      return full(o);
    }
    if (fn === 'accept') {
      if (o.status !== 'new') throw bad('이미 처리한 의뢰예요.');
      if (!(a.p_days >= 3 && a.p_days <= 60)) throw bad('응답 기간은 3일에서 60일까지예요.');
      if (!(a.p_price >= 0 && a.p_price <= 10000000)) throw bad('금액을 다시 확인해 주세요.');
      if (a.p_price > 0 && !setting.bank) throw bad('먼저 입금 안내에 계좌를 적어 주세요.');
      let c = a.p_church == null ? null : churches.find(x => x.id === a.p_church);
      if (a.p_church != null && !c) throw bad('고른 교회를 찾지 못했어요. 화면을 새로 열어 주세요.');
      if (c) c.seq++;
      else {
        const no = churches.reduce((m, x) => Math.max(m, x.no), 0) + 1;
        c = { id: 'demo-church-' + no, no, name: o.church, seq: 1 };
        churches.push(c);
      }
      Object.assign(c, { dept: o.dept, last: o.created, email: o.email });
      o.code = codeOf(c) + '-' + c.seq;
      if (semOf(o) && o.expected[o.product] < 10) { o.church_ok = iso(0); o.surveys = []; o.questions = {}; } else makeSurveys(o);
      o.status = 'accepted'; o.price = a.p_price; o.days = a.p_days; o.paid = a.p_price === 0 ? iso(0) : null; o.job = job('mail_accept'); if (!o.surveys.length) tryOpen(o);
    } else if (fn === 'reject') {
      if (o.status !== 'new') throw bad('이미 처리한 의뢰예요.');
      if (String(a.p_note || '').length > 300) throw bad('거절 까닭은 300자까지예요.');
      if (a.p_mail && !o.email) throw bad('담당자 이메일이 없어요.');
      o.status = 'rejected'; o.reject_note = String(a.p_note || ''); o.job = a.p_mail ? job('mail_reject') : null;
    } else if (fn === 'cancel') {
      if (['new', 'rejected', 'cancelled', 'sent'].includes(o.status)) throw bad('지금은 취소할 수 없어요.');
      o.status = 'cancelled'; o.job = null;
    } else if (fn === 'paid') {
      if (o.status !== 'accepted') throw bad('수락한 의뢰만 입금을 확인할 수 있어요.');
      o.paid = a.p_paid ? iso(0) : null; tryOpen(o);
    } else if (fn === 'close') {
      if (o.status !== 'open') throw bad('받고 있는 설문이 아니에요.');
      close(o);
    } else if (fn === 'extend') {
      if (o.status !== 'open' && o.status !== 'few') throw bad('지금은 날짜를 바꿀 수 없어요.');
      if (!a.p_close || a.p_close < kday(0) || a.p_close > kday(90)) throw bad('오늘부터 90일 안의 날짜를 골라 주세요.');
      o.status = 'open'; o.close_on = a.p_close; o.closed = null; o.job = job('mail_open');
    } else if (fn === 'go') {
      if (o.status !== 'few') throw bad('지금은 할 수 없어요.');
      if (!o.surveys.some(s => s.n >= 10)) throw bad('응답이 10명을 넘은 설문이 없어요.');
      o.surveys.forEach(s => { s.skip = s.n < 10; });
      o.status = 'closed'; o.job = job('analyze');
    } else if (fn === 'topic') {
      if (!['few', 'closed', 'draft'].includes(o.status)) throw bad('지금은 주제를 바꿀 수 없어요.');
      const enough = o.surveys.some(s => s.n >= 10);
      if (!enough && ((!a.p_topic && !(o.kit || {}).pack) || !a.p_minutes)) throw bad('답이 10명보다 적으면 주제와 시간을 모두 골라 주세요.');
      o.surveys.forEach(s => { s.skip = !enough; });
      o.kit = Object.assign({}, (o.kit || {}).pack ? { pack: true } : {}, a.p_topic ? { topic: a.p_topic } : {}, a.p_minutes ? { minutes: a.p_minutes } : {}); o.status = 'closed'; o.job = job('analyze');
    } else if (fn === 'redo') {
      if (o.purged) throw bad('응답을 이미 지웠어요.');
      o.status = 'closed'; o.job = job('analyze');
    } else if (fn === 'send') {
      if (!o.result || (o.status !== 'draft' && o.status !== 'sent')) throw bad('보낼 보고서가 아직 없어요.');
      if (a.p_read !== true) throw bad('보고서를 끝까지 읽고 확인해 주세요.');
      if (o.result.pdf_rev !== o.result.rev) throw bad('고친 글로 PDF를 만드는 중이에요. 다 만들어진 뒤에 보내 주세요.');
      o.job = job('mail_send');
    } else if (fn === 'retry') {
      if (!o.job || o.job.state !== 'fail') throw bad('다시 할 일이 없어요.');
      o.job = job(o.job.kind);
    }
    return row(o);
  }
  const orig = D.rpc;
  D.rpc = (name, a) => {
    if (!NAMES.includes(name) || mode === 'out' || mode === 'notadmin') return orig(name, a);
    return new Promise((ok, no) => setTimeout(() => {
      if (oneError) { oneError = false; return no(Object.assign(new Error('internal'), { code: 'XX000', status: 500 })); }
      try { ok(copy(answer(name, a || {}))); } catch (e) { no(e); }
    }, 120));
  };
})();
