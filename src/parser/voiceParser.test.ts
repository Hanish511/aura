import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHATTER_WARNING_MESSAGE,
  DEFAULT_ANCHORS,
  formatTime12h,
  parseVoiceTranscript,
} from './voiceParser.ts';

test('Sample 1: Full brain dump + routine override + relative study block + ambiguous reminder', () => {
  const input =
    'Today I will reach home by 2:30. Tomorrow I have to bring a lab record so remind me tonight. After going home I have to study for 2 hours and complete my DBMS assignment.';

  const res = parseVoiceTranscript(input, DEFAULT_ANCHORS);

  assert.equal(res.status, 'ok');
  assert.ok(res.routineOverride, 'Should detect routine override');
  assert.equal(res.routineOverride.previousTime, '16:30');
  assert.equal(res.routineOverride.newTime, '14:30');
  assert.equal(res.activeReachHome, '14:30');

  assert.equal(res.tasks.length, 2);

  const reminderTask = res.tasks[0];
  assert.equal(reminderTask.kind, 'reminder');
  assert.equal(reminderTask.timeStatus, 'ambiguous');
  assert.equal(reminderTask.vagueLabel, 'Tonight');
  assert.deepEqual(reminderTask.quickPickTimes, ['20:00', '21:00', '21:30', '22:00']);
  assert.match(reminderTask.title, /lab record/i);

  const studyTask = res.tasks[1];
  assert.equal(studyTask.kind, 'study');
  assert.equal(studyTask.scheduledTime, '15:00');
  assert.equal(studyTask.durationMinutes, 120);
  assert.equal(studyTask.timeStatus, 'resolved');
  assert.match(studyTask.title, /DBMS assignment/i);

  const studyBlock = res.proposedBlocks.find((b) => b.linkedTaskId === studyTask.id);
  assert.ok(studyBlock);
  assert.equal(studyBlock.startTime, '15:00');
  assert.equal(studyBlock.endTime, '17:00');
});

test('Sample 2: Tenglish & Hinglish code-switching mix normalizes cleanly while preserving snippets', () => {
  const input =
    'రేపు morning 9కి OS assignment submit చెయ్యాలి, and आज रात को 1 hour coding practice करना है.';

  const res = parseVoiceTranscript(input, DEFAULT_ANCHORS);

  assert.equal(res.status, 'ok');
  assert.equal(res.tasks.length, 2);

  const tenglishTask = res.tasks[0];
  assert.equal(tenglishTask.detectedLanguageMix, 'Tenglish');
  assert.equal(tenglishTask.dayScope, 'tomorrow');
  assert.equal(tenglishTask.scheduledTime, '09:00');
  assert.equal(tenglishTask.timeStatus, 'resolved');
  assert.match(tenglishTask.title, /submit os assignment/i);
  assert.match(tenglishTask.originalSnippet, /రేపు/);

  const hinglishTask = res.tasks[1];
  assert.equal(hinglishTask.detectedLanguageMix, 'Hinglish');
  assert.equal(hinglishTask.dayScope, 'tonight');
  assert.equal(hinglishTask.durationMinutes, 60);
  assert.equal(hinglishTask.timeStatus, 'ambiguous');
  assert.equal(hinglishTask.vagueLabel, 'Tonight');
  assert.match(hinglishTask.title, /practice coding|coding practice/i);
  assert.match(hinglishTask.originalSnippet, /आज रात को/);
});

test('Sample 3: Ambiguous or vague time flags tonight with quick pick chips', () => {
  const input = 'Remind me tonight to pack my record book.';
  const res = parseVoiceTranscript(input, DEFAULT_ANCHORS);

  assert.equal(res.status, 'ok');
  assert.equal(res.tasks.length, 1);
  assert.equal(res.tasks[0].kind, 'reminder');
  assert.equal(res.tasks[0].timeStatus, 'ambiguous');
  assert.equal(res.tasks[0].vagueLabel, 'Tonight');
  assert.deepEqual(res.tasks[0].quickPickTimes, ['20:00', '21:00', '21:30', '22:00']);
  assert.match(res.tasks[0].title, /pack record book/i);
});

test('Sample 4: Noisy or low-confidence audio returns low_confidence status and blocks auto-commit', () => {
  const input = '[Noisy corridor static]... submit... maybe tomorrow... [unclear]';
  const res = parseVoiceTranscript(input, DEFAULT_ANCHORS);

  assert.equal(res.status, 'low_confidence');
  assert.equal(res.tasks.length, 0);
  assert.equal(res.proposedBlocks.length, 0);
  assert.match(res.warningTitle ?? '', /background noise detected/i);
});

test('Relative calculation respects updated freshen-up buffer and formats 12h cleanly', () => {
  const res = parseVoiceTranscript('Home at 5 pm. After going home study for 1.5 hours.', {
    ...DEFAULT_ANCHORS,
    freshenUpMinutes: 45,
  });

  assert.equal(res.status, 'ok');
  assert.equal(res.activeReachHome, '17:00');
  assert.equal(res.proposedBlocks.length, 1);
  assert.equal(res.proposedBlocks[0].startTime, '17:45');
  assert.equal(res.proposedBlocks[0].endTime, '19:15');
  assert.equal(formatTime12h('17:45'), '5:45 PM');
});

test('Telugu script and phonetic Tenglish SOV overrides & task verbs parse accurately', () => {
  const tenglish = parseVoiceTranscript(
    'Ivala sayantram 6 ki intiki vastanu, tarvata 2 hours DBMS chadvali. Repu podunna 8 ki OS lab record rayali.',
    DEFAULT_ANCHORS,
    'te-IN',
  );

  assert.equal(tenglish.status, 'ok');
  assert.ok(tenglish.routineOverride);
  assert.equal(tenglish.routineOverride.newTime, '18:00');
  assert.equal(tenglish.tasks.length, 2);
  assert.equal(tenglish.tasks[0].detectedLanguageMix, 'Tenglish');
  assert.equal(tenglish.tasks[0].scheduledTime, '18:30');
  assert.equal(tenglish.tasks[0].durationMinutes, 120);
  assert.match(tenglish.tasks[0].title, /dbms/i);

  assert.equal(tenglish.tasks[1].dayScope, 'tomorrow');
  assert.equal(tenglish.tasks[1].scheduledTime, '08:00');
  assert.match(tenglish.tasks[1].title, /os lab record/i);

  const teluguScript = parseVoiceTranscript(
    'ఈరోజు సాయంత్రం 5 కి ఇంటికి వస్తాను, తర్వాత 1 hour Python practice చేయాలి',
    DEFAULT_ANCHORS,
    'te-IN',
  );
  assert.equal(teluguScript.status, 'ok');
  assert.equal(teluguScript.activeReachHome, '17:00');
  assert.equal(teluguScript.tasks.length, 1);
  assert.equal(teluguScript.tasks[0].scheduledTime, '17:30');
  assert.match(teluguScript.tasks[0].title, /practice python/i);
});

test('Common en-IN phonetic mishearings of Tenglish normalize cleanly', () => {
  const res = parseVoiceTranscript(
    'In tiki 3 pm vastanu. Repo morning 9 ki lab record submit cheyali. Evaru sign tram 7 ki CN notes revise cheyali.',
    DEFAULT_ANCHORS,
    'en-IN',
  );

  assert.equal(res.status, 'ok');
  assert.equal(res.activeReachHome, '15:00');
  assert.equal(res.tasks.length, 2);
  assert.equal(res.tasks[0].dayScope, 'tomorrow');
  assert.equal(res.tasks[0].scheduledTime, '09:00');
  assert.match(res.tasks[0].title, /submit lab record/i);
  assert.equal(res.tasks[1].dayScope, 'today');
  assert.equal(res.tasks[1].scheduledTime, '19:00');
  assert.match(res.tasks[1].title, /cn notes/i);
});

test('Tamil, Kannada, and Malayalam academic phrases parse accurately', () => {
  const tamil = parseVoiceTranscript(
    'Naalai kaalai 9 manikku OS assignment submit seyyanum',
    DEFAULT_ANCHORS,
    'ta-IN',
  );
  assert.equal(tamil.status, 'ok');
  assert.equal(tamil.tasks[0].detectedLanguageMix, 'Tanglish');
  assert.equal(tamil.tasks[0].dayScope, 'tomorrow');
  assert.equal(tamil.tasks[0].scheduledTime, '09:00');

  const kannada = parseVoiceTranscript(
    'Naale beligge 8 gantege DBMS notes odabeku',
    DEFAULT_ANCHORS,
    'kn-IN',
  );
  assert.equal(kannada.status, 'ok');
  assert.equal(kannada.tasks[0].detectedLanguageMix, 'Kanglish');
  assert.equal(kannada.tasks[0].dayScope, 'tomorrow');
  assert.equal(kannada.tasks[0].scheduledTime, '08:00');

  const malayalam = parseVoiceTranscript(
    'നാളെ രാവിലെ 10 മണിക്ക് Physics assignment പഠിക്കണം',
    DEFAULT_ANCHORS,
    'ml-IN',
  );
  assert.equal(malayalam.status, 'ok');
  assert.equal(malayalam.tasks[0].detectedLanguageMix, 'Manglish');
  assert.equal(malayalam.tasks[0].dayScope, 'tomorrow');
  assert.equal(malayalam.tasks[0].scheduledTime, '10:00');
});

test('Strict Anti-Gibberish & Conversational Chatter Gate rejects non-actionable speech with calm warning', () => {
  const chatterInputs = [
    'baat kar lete hain samajh mein aati hai kya',
    'Are you getting what I am trying to say?',
    'Hello testing 1 2 3 can you hear me',
    'I have to tell you something funny about what happened earlier',
    'Mujhe aaj kuch baat karna hai tumse',
    'Yeah so basically I was just sitting around thinking about whether we should maybe go or not because nobody told us anything',
    'I have to',
  ];

  for (const input of chatterInputs) {
    const res = parseVoiceTranscript(input, DEFAULT_ANCHORS);
    assert.equal(res.status, 'low_confidence', `Expected rejection for: ${input}`);
    assert.equal(res.tasks.length, 0, `Expected 0 tasks for: ${input}`);
    assert.equal(res.proposedBlocks.length, 0, `Expected 0 blocks for: ${input}`);
    assert.equal(res.warningTitle, CHATTER_WARNING_MESSAGE);
  }
});

test('AM/PM before Telugu/Tenglish postpositions and DSA/class tasks parse cleanly', () => {
  const mixed = parseVoiceTranscript(
    '5 pm ki intiki, 6 pm ki DSA class',
    DEFAULT_ANCHORS,
    'te-IN',
  );
  assert.equal(mixed.status, 'ok');
  assert.ok(mixed.routineOverride);
  assert.equal(mixed.routineOverride.newTime, '17:00');
  assert.equal(mixed.activeReachHome, '17:00');
  assert.equal(mixed.tasks.length, 1);
  assert.equal(mixed.tasks[0].kind, 'study');
  assert.equal(mixed.tasks[0].scheduledTime, '18:00');
  assert.match(mixed.tasks[0].title, /dsa class/i);

  const teluguScript = parseVoiceTranscript(
    'ఈరోజు 4 లోపు ఇంటికి, రాత్రి DSA project revise చేయాలి',
    DEFAULT_ANCHORS,
    'te-IN',
  );
  assert.equal(teluguScript.status, 'ok');
  assert.ok(teluguScript.routineOverride);
  assert.equal(teluguScript.routineOverride.newTime, '16:00');
  assert.equal(teluguScript.tasks.length, 1);
  assert.equal(teluguScript.tasks[0].dayScope, 'tonight');
  assert.equal(teluguScript.tasks[0].timeStatus, 'ambiguous');
  assert.match(teluguScript.tasks[0].title, /revise dsa project/i);

  const intikiFirst = parseVoiceTranscript('Intiki 3 ki', DEFAULT_ANCHORS, 'te-IN');
  assert.equal(intikiFirst.status, 'ok');
  assert.ok(intikiFirst.routineOverride);
  assert.equal(intikiFirst.routineOverride.newTime, '15:00');

  const repuExam = parseVoiceTranscript(
    'Repu podunna 9 am ki OS exam',
    DEFAULT_ANCHORS,
    'te-IN',
  );
  assert.equal(repuExam.status, 'ok');
  assert.equal(repuExam.tasks.length, 1);
  assert.equal(repuExam.tasks[0].dayScope, 'tomorrow');
  assert.equal(repuExam.tasks[0].scheduledTime, '09:00');
  assert.match(repuExam.tasks[0].title, /os exam/i);

  const unpunctuatedSpoken = parseVoiceTranscript(
    '5 pm ki intiki 6 pm ki DSA project revise cheyali',
    DEFAULT_ANCHORS,
    'te-IN',
  );
  assert.equal(unpunctuatedSpoken.status, 'ok');
  assert.ok(unpunctuatedSpoken.routineOverride);
  assert.equal(unpunctuatedSpoken.routineOverride.newTime, '17:00');
  assert.equal(unpunctuatedSpoken.tasks.length, 1);
  assert.equal(unpunctuatedSpoken.tasks[0].scheduledTime, '18:00');
  assert.match(unpunctuatedSpoken.tasks[0].title, /^revise dsa project$/i);
});

test('Point-in-time actions, deadlines, and on-the-way errands do NOT become 1-hour blocks while sustained work does', () => {
  const tomorrowSubmit = parseVoiceTranscript(
    'Submit OS assignment tomorrow at 2 PM',
    DEFAULT_ANCHORS,
  );
  assert.equal(tomorrowSubmit.status, 'ok');
  assert.equal(tomorrowSubmit.tasks.length, 1);
  assert.equal(tomorrowSubmit.tasks[0].kind, 'task');
  assert.equal(tomorrowSubmit.tasks[0].dayScope, 'tomorrow');
  assert.equal(tomorrowSubmit.tasks[0].scheduledTime, '14:00');
  assert.equal(tomorrowSubmit.tasks[0].durationMinutes, null);
  assert.equal(tomorrowSubmit.tasks[0].createsTimelineBlock, false);
  assert.equal(tomorrowSubmit.proposedBlocks.length, 0);

  const mixedToday = parseVoiceTranscript(
    'Hand in physics lab report at 2 PM. Call mentor at 4:30 PM. Buy milk while coming home. At 6 PM finish DBMS assignment. Revise CN notes for 1.5 hours at 8 PM.',
    DEFAULT_ANCHORS,
  );
  assert.equal(mixedToday.status, 'ok');
  assert.equal(mixedToday.tasks.length, 5);

  const handIn = mixedToday.tasks[0];
  assert.equal(handIn.kind, 'task');
  assert.equal(handIn.scheduledTime, '14:00');
  assert.equal(handIn.durationMinutes, null);
  const handInBlock = mixedToday.proposedBlocks.find((b) => b.linkedTaskId === handIn.id);
  assert.ok(handInBlock);
  assert.equal(handInBlock.isPointInTime, true);
  assert.equal(handInBlock.startTime, '14:00');
  assert.equal(handInBlock.endTime, '14:00');

  const callMentor = mixedToday.tasks[1];
  assert.equal(callMentor.kind, 'task');
  assert.equal(callMentor.scheduledTime, '16:30');
  assert.equal(callMentor.durationMinutes, null);
  const callBlock = mixedToday.proposedBlocks.find((b) => b.linkedTaskId === callMentor.id);
  assert.ok(callBlock);
  assert.equal(callBlock.isPointInTime, true);

  const buyMilk = mixedToday.tasks[2];
  assert.equal(buyMilk.kind, 'task');
  assert.equal(buyMilk.scheduledTime, null);
  assert.equal(buyMilk.durationMinutes, null);
  assert.equal(buyMilk.createsTimelineBlock, false);
  assert.equal(mixedToday.routineOverride, null);

  const finishAssignment = mixedToday.tasks[3];
  assert.equal(finishAssignment.kind, 'study');
  assert.equal(finishAssignment.scheduledTime, '18:00');
  assert.equal(finishAssignment.durationMinutes, 60);
  const finishBlock = mixedToday.proposedBlocks.find((b) => b.linkedTaskId === finishAssignment.id);
  assert.ok(finishBlock);
  assert.equal(finishBlock.isPointInTime, false);
  assert.equal(finishBlock.startTime, '18:00');
  assert.equal(finishBlock.endTime, '19:00');

  const reviseNotes = mixedToday.tasks[4];
  assert.equal(reviseNotes.kind, 'study');
  assert.equal(reviseNotes.scheduledTime, '20:00');
  assert.equal(reviseNotes.durationMinutes, 90);
  const reviseBlock = mixedToday.proposedBlocks.find((b) => b.linkedTaskId === reviseNotes.id);
  assert.ok(reviseBlock);
  assert.equal(reviseBlock.isPointInTime, false);
  assert.equal(reviseBlock.startTime, '20:00');
  assert.equal(reviseBlock.endTime, '21:30');

  const errands = parseVoiceTranscript(
    'Pay hostel fee at 11 AM. Register for hackathon by 5 PM. Pick up printout on the way home at 5:30 PM.',
    DEFAULT_ANCHORS,
  );
  assert.equal(errands.status, 'ok');
  assert.equal(errands.tasks.length, 3);
  for (const t of errands.tasks) {
    assert.equal(t.kind, 'task');
    assert.equal(t.durationMinutes, null);
  }
  for (const b of errands.proposedBlocks) {
    assert.equal(b.isPointInTime, true);
    assert.equal(b.startTime, b.endTime);
  }
});

test('Hindi/Devanagari multi-clause home arrival override, 2-hour duration, and clean English study title', () => {
  const input = 'आज मैं घर को 3:00 बजे जाऊंगा जाने के बाद 2 घंटे फिजिक्स एग्जाम के लिए पढ़ना है';
  const res = parseVoiceTranscript(
    input,
    { ...DEFAULT_ANCHORS, reachHome: '14:30' },
    'hi-IN',
  );

  assert.equal(res.status, 'ok');
  assert.ok(res.routineOverride, 'Should detect Reach home override from Hindi clause');
  assert.equal(res.routineOverride.previousTime, '14:30');
  assert.equal(res.routineOverride.newTime, '15:00');
  assert.equal(res.activeReachHome, '15:00');

  assert.equal(res.tasks.length, 1);
  const task = res.tasks[0];
  assert.equal(task.title, 'Study Physics Exam');
  assert.equal(task.kind, 'study');
  assert.equal(task.dayScope, 'today');
  assert.equal(task.scheduledTime, '15:30');
  assert.equal(task.durationMinutes, 120);
  assert.equal(task.timeStatus, 'resolved');
  assert.equal(task.detectedLanguageMix, 'Hinglish');

  assert.equal(res.proposedBlocks.length, 1);
  assert.equal(res.proposedBlocks[0].title, 'Study Physics Exam');
  assert.equal(res.proposedBlocks[0].startTime, '15:30');
  assert.equal(res.proposedBlocks[0].endTime, '17:30');
  assert.equal(res.proposedBlocks[0].isPointInTime, false);
});

test('Hindi/Hinglish sequence connectors, durations, academic nouns, and point-in-time actions parse accurately', () => {
  const connectors = parseVoiceTranscript(
    'आज मैं घर 4 बजे पहुँचूँगी फिर 1.5 घण्टे केमिस्ट्री नोट्स रिवीजन करना है',
    DEFAULT_ANCHORS,
    'hi-IN',
  );
  assert.equal(connectors.status, 'ok');
  assert.equal(connectors.activeReachHome, '16:00');
  assert.equal(connectors.tasks.length, 1);
  assert.equal(connectors.tasks[0].scheduledTime, '16:30');
  assert.equal(connectors.tasks[0].durationMinutes, 90);
  assert.match(connectors.tasks[0].title, /revise chemistry notes/i);

  const hinglish = parseVoiceTranscript(
    'Aaj main ghar 5 baje pahunchunga uske baad 2 ghante maths exam prepare karna hai aur kal 10 baje assignment submit karna hai',
    DEFAULT_ANCHORS,
    'hi-IN',
  );
  assert.equal(hinglish.status, 'ok');
  assert.equal(hinglish.activeReachHome, '17:00');
  assert.equal(hinglish.tasks.length, 2);
  assert.equal(hinglish.tasks[0].scheduledTime, '17:30');
  assert.equal(hinglish.tasks[0].durationMinutes, 120);
  assert.equal(hinglish.tasks[0].kind, 'study');
  assert.match(hinglish.tasks[0].title, /maths exam/i);

  assert.equal(hinglish.tasks[1].dayScope, 'tomorrow');
  assert.equal(hinglish.tasks[1].kind, 'task');
  assert.equal(hinglish.tasks[1].durationMinutes, null);
  assert.match(hinglish.tasks[1].title, /submit assignment/i);

  const devanagariMix = parseVoiceTranscript(
    'कल शाम 6 बजे बायोलॉजी प्रोजेक्ट पूरा करना है और 45 मिनट कोडिंग प्रैक्टिस करना है',
    DEFAULT_ANCHORS,
    'hi-IN',
  );
  assert.equal(devanagariMix.status, 'ok');
  assert.equal(devanagariMix.tasks.length, 2);
  assert.equal(devanagariMix.tasks[0].dayScope, 'tomorrow');
  assert.equal(devanagariMix.tasks[0].scheduledTime, '18:00');
  assert.match(devanagariMix.tasks[0].title, /complete biology project/i);
  assert.equal(devanagariMix.tasks[1].durationMinutes, 45);
  assert.match(devanagariMix.tasks[1].title, /practice coding/i);
});




