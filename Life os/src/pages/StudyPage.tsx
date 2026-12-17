import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Play,
  Pause,
  RotateCcw,
  Plus,
  CheckSquare,
  Square,
  Trash2,
  Sparkles,
  Clock,
  GraduationCap,
  BarChart3,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Save,
  Layers,
} from 'lucide-react';
import type { BootstrapPayload, StudyMilestone, StudySubject } from '../types';
import { api } from '../api';
import {
  RetroCard,
  RetroButton,
  MicroLabel,
  RubberStamp,
  SegmentedRetroMeter,
  StudyCassetteSvg,
  EmptyLedgerSvg,
  RetroBarChart,
} from '../components/RetroPrimitives';
import { playClick, playSuccessChime } from '../utils/sound';

interface StudyPageProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
}

export function StudyPage({ data, onRefresh }: StudyPageProps) {
  const [filter, setFilter] = useState<'all' | 'subject' | 'skill'>('all');
  const [openSubjectId, setOpenSubjectId] = useState<string | null>(
    () => sessionStorage.getItem('lifeos_open_subject') || null
  );
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});

  // Pomodoro Deck
  const [selectedSubjectId, setSelectedSubjectId] = useState(data.subjects[0]?.id || '');
  const [presetMins, setPresetMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessionNotes, setSessionNotes] = useState('');

  // New Subject/Skill form
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<'subject' | 'skill'>('skill');
  const [newTargetHrs, setNewTargetHrs] = useState('25');
  const [newColor, setNewColor] = useState('#F56438');
  const [newNotes, setNewNotes] = useState('');

  // Opened Subject Edit State
  const [editTitle, setEditTitle] = useState('');
  const [editTargetHrs, setEditTargetHrs] = useState('20');
  const [editStatus, setEditStatus] = useState('ACTIVE');
  const [editNotes, setEditNotes] = useState('');
  const [detailsSavedMsg, setDetailsSavedMsg] = useState('');

  // Topic & Subtopic inputs
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicMins, setNewTopicMins] = useState('60');
  const [subtopicInputs, setSubtopicInputs] = useState<Record<string, { title: string; notes: string }>>({});
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);

  const openSubject = data.subjects.find((s) => s.id === openSubjectId) || null;

  const handleOpenSubject = (id: string) => {
    playClick();
    setOpenSubjectId(id);
    setSelectedSubjectId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (openSubjectId) {
      sessionStorage.setItem('lifeos_open_subject', openSubjectId);
    } else {
      sessionStorage.removeItem('lifeos_open_subject');
    }
  }, [openSubjectId]);

  useEffect(() => {
    if (openSubjectId && !data.subjects.some((s) => s.id === openSubjectId)) {
      setOpenSubjectId(null);
    }
  }, [data.subjects, openSubjectId]);

  useEffect(() => {
    if (openSubject) {
      setEditTitle(openSubject.name);
      setEditTargetHrs(String(openSubject.target_hours));
      setEditStatus(openSubject.status || 'ACTIVE');
      setEditNotes(openSubject.notes || '');
      setDetailsSavedMsg('');
    }
  }, [openSubject?.id]);

  useEffect(() => {
    if (!selectedSubjectId && data.subjects[0]?.id) {
      setSelectedSubjectId(data.subjects[0].id);
    }
  }, [data.subjects, selectedSubjectId]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playSuccessChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  const setTimerPreset = (mins: number) => {
    setRunning(false);
    setPresetMins(mins);
    setSecondsLeft(mins * 60);
  };

  const handleLogTimerSession = async () => {
    const targetId = openSubject?.id || selectedSubjectId;
    if (!targetId) return;
    const elapsedMins = Math.max(5, Math.round((presetMins * 60 - secondsLeft) / 60) || presetMins);
    await api.logStudySession({
      subject_id: targetId,
      date: data.date,
      duration_minutes: elapsedMins,
      notes: sessionNotes.trim() || `${elapsedMins}m focus block`,
    });
    playSuccessChime();
    setSessionNotes('');
    setTimerPreset(presetMins);
    await onRefresh();
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = (await api.addSubject({
      name: newName.trim(),
      kind: newKind,
      target_hours: Number(newTargetHrs) || 20,
      color: newColor,
      notes: newNotes.trim(),
    })) as { id: string };
    playSuccessChime();
    setNewName('');
    setNewNotes('');
    await onRefresh();
    if (created?.id) handleOpenSubject(created.id);
  };

  const handleSaveSubjectDetails = async () => {
    if (!openSubject) return;
    await api.updateSubject(openSubject.id, {
      name: editTitle.trim() || openSubject.name,
      target_hours: Number(editTargetHrs) || openSubject.target_hours,
      status: editStatus,
      notes: editNotes,
    });
    playSuccessChime();
    setDetailsSavedMsg('SAVED');
    setTimeout(() => setDetailsSavedMsg(''), 1500);
    await onRefresh();
  };

  const handleAddTopic = async (e: React.FormEvent, subjectId: string) => {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    const res = (await api.addMilestone({
      subject_id: subjectId,
      title: newTopicTitle.trim(),
      est_minutes: Number(newTopicMins) || 60,
    })) as { id: string };
    setNewTopicTitle('');
    if (res?.id) {
      setExpandedTopics((prev) => ({ ...prev, [res.id]: true }));
    }
    await onRefresh();
  };

  const handleAddSubtopic = async (milestoneId: string) => {
    const entry = subtopicInputs[milestoneId];
    const title = (entry?.title || '').trim();
    if (!title) return;
    await api.addSubtopic({
      milestone_id: milestoneId,
      title,
      notes: (entry?.notes || '').trim(),
    });
    setSubtopicInputs((prev) => ({ ...prev, [milestoneId]: { title: '', notes: '' } }));
    setExpandedTopics((prev) => ({ ...prev, [milestoneId]: true }));
    await onRefresh();
  };

  const handleAiRoadmap = async (sub: StudySubject) => {
    setAiBusyId(sub.id);
    try {
      const res = await api.aiAssist({
        mode: 'study_roadmap',
        prompt: sub.name,
        context: { kind: sub.kind, target_hours: sub.target_hours, existing: sub.milestones.map((m) => m.title) },
      });
      const cleaned = res.text.replace(/```json|```/g, '').trim();
      let items: Array<{ title: string; est_minutes?: number }> = [];
      try {
        const parsed = JSON.parse(cleaned);
        items = Array.isArray(parsed) ? parsed : parsed.milestones || [];
      } catch {
        items = res.text
          .split('\n')
          .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
          .filter(Boolean)
          .slice(0, 4)
          .map((title) => ({ title, est_minutes: 60 }));
      }
      for (const item of items.slice(0, 4)) {
        if (item.title) {
          await api.addMilestone({
            subject_id: sub.id,
            title: item.title,
            est_minutes: item.est_minutes || 60,
          });
        }
      }
      playSuccessChime();
      await onRefresh();
    } finally {
      setAiBusyId(null);
    }
  };

  const handleAiSubtopics = async (topic: StudyMilestone) => {
    setAiBusyId(topic.id);
    try {
      const res = await api.aiAssist({
        mode: 'subtopic_breakdown',
        prompt: topic.title,
        context: { existing: (topic.subtopics || []).map((s) => s.title) },
      });
      const cleaned = res.text.replace(/```json|```/g, '').trim();
      let items: Array<{ title: string; notes?: string }> = [];
      try {
        const parsed = JSON.parse(cleaned);
        items = Array.isArray(parsed) ? parsed : parsed.subtopics || [];
      } catch {
        items = res.text
          .split('\n')
          .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
          .filter(Boolean)
          .slice(0, 4)
          .map((title) => ({ title, notes: '' }));
      }
      for (const item of items.slice(0, 4)) {
        if (item.title) {
          await api.addSubtopic({
            milestone_id: topic.id,
            title: item.title,
            notes: item.notes || '',
          });
        }
      }
      setExpandedTopics((prev) => ({ ...prev, [topic.id]: true }));
      playSuccessChime();
      await onRefresh();
    } finally {
      setAiBusyId(null);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const todayMins = data.studySessionsToday.reduce((s, x) => s + x.duration_minutes, 0);
  const filteredSubjects = data.subjects.filter((s) => filter === 'all' || s.kind === filter);
  const subjectNameMap = Object.fromEntries(data.subjects.map((s) => [s.id, s.name]));

  const studyChartData = data.trends.map((t) => ({
    label: t.label,
    value: t.studyMinutes,
    highlight: t.date === data.date,
  }));

  return (
    <div className="space-y-6">
      {/* OPENED SKILL / SUBJECT WORKSPACE RENDERED AT THE TOP WHEN OPEN */}
      {openSubject && (
        <RetroCard
          featured
          headerLeft={
            <div className="flex flex-wrap items-center gap-3">
              <RetroButton
                size="sm"
                variant="surface"
                onClick={() => setOpenSubjectId(null)}
              >
                <ArrowLeft className="w-3.5 h-3.5" /> ALL TRACKS
              </RetroButton>
              <span
                className="w-4 h-4 border-2 border-[#090A0F]"
                style={{ backgroundColor: openSubject.color }}
              />
              <h2 className="font-bold text-lg tracking-tight">{openSubject.name}</h2>
              <RubberStamp label={openSubject.kind.toUpperCase()} color={openSubject.color} />
              <RubberStamp label={openSubject.status || 'ACTIVE'} color="#59AC99" tilt="2deg" />
            </div>
          }
          headerRight={
            <div className="flex flex-wrap items-center gap-2">
              <RetroButton
                size="sm"
                variant="yellow"
                onClick={() => handleAiRoadmap(openSubject)}
                disabled={aiBusyId === openSubject.id}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiBusyId === openSubject.id ? 'MAPPING...' : 'AI GENERATE TOPICS'}
              </RetroButton>
              <RetroButton
                size="sm"
                variant="red"
                onClick={async (e) => {
                  e.stopPropagation();
                  const target = openSubject.id;
                  setOpenSubjectId(null);
                  await api.deleteSubject(target);
                  await onRefresh();
                }}
              >
                <Trash2 className="w-3.5 h-3.5" /> DELETE TRACK
              </RetroButton>
            </div>
          }
        >
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* LEFT PANEL: METADATA, PROGRESS, QUICK LOG & NOTES */}
            <div className="xl:col-span-4 space-y-4">
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-4 space-y-3">
                <div className="flex justify-between items-baseline">
                  <MicroLabel>PROGRESS ARCHIVE</MicroLabel>
                  <span className="font-mono-retro text-xs font-bold text-[#FCAB20]">
                    {Math.round((openSubject.logged_minutes / 60) * 10) / 10} / {openSubject.target_hours} HRS
                  </span>
                </div>
                <SegmentedRetroMeter
                  value={openSubject.logged_minutes / 60}
                  max={openSubject.target_hours}
                  color={openSubject.color}
                />
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <MicroLabel className="mr-1">QUICK LOG:</MicroLabel>
                  {[25, 45, 60].map((m) => (
                    <RetroButton
                      key={m}
                      size="sm"
                      variant="surface"
                      onClick={async () => {
                        await api.logStudySession({
                          subject_id: openSubject.id,
                          date: data.date,
                          duration_minutes: m,
                          notes: `${openSubject.name} — ${m}m study block`,
                        });
                        playSuccessChime();
                        await onRefresh();
                      }}
                    >
                      +{m}M
                    </RetroButton>
                  ))}
                </div>
              </div>

              <div className="border-2 border-[#090A0F] bg-[#14151B] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <MicroLabel>TRACK SETTINGS &amp; NOTES</MicroLabel>
                  {detailsSavedMsg && <RubberStamp label={detailsSavedMsg} color="#59AC99" />}
                </div>
                <div>
                  <MicroLabel className="block mb-1">NAME</MicroLabel>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="retro-input w-full px-3 py-1.5 text-sm font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <MicroLabel className="block mb-1">TARGET HRS</MicroLabel>
                    <input
                      type="number"
                      min={1}
                      value={editTargetHrs}
                      onChange={(e) => setEditTargetHrs(e.target.value)}
                      className="retro-input w-full px-2.5 py-1.5 text-xs font-mono-retro"
                    />
                  </div>
                  <div>
                    <MicroLabel className="block mb-1">STATUS</MicroLabel>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="retro-input w-full px-2 py-1.5 text-xs font-mono-retro"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="PAUSED">PAUSED</option>
                      <option value="MASTERED">MASTERED</option>
                    </select>
                  </div>
                </div>
                <div>
                  <MicroLabel className="block mb-1">SYLLABUS / RESOURCE NOTES</MicroLabel>
                  <textarea
                    rows={4}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Key books, links, study approach..."
                    className="retro-input w-full p-2.5 text-xs leading-relaxed"
                  />
                </div>
                <RetroButton size="sm" variant="teal" className="w-full" onClick={handleSaveSubjectDetails}>
                  <Save className="w-3.5 h-3.5" /> SAVE TRACK DETAILS
                </RetroButton>
              </div>
            </div>

            {/* RIGHT PANEL: TOPICS & SUB-TOPICS CURRICULUM TREE */}
            <div className="xl:col-span-8 space-y-4">
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#FCAB20]" />
                    <h3 className="font-bold text-base">TOPICS &amp; SUB-TOPICS CURRICULUM</h3>
                  </div>
                  <MicroLabel>
                    {openSubject.milestones.filter((m) => m.completed).length}/{openSubject.milestones.length} TOPICS DONE
                  </MicroLabel>
                </div>

                <form onSubmit={(e) => handleAddTopic(e, openSubject.id)} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newTopicTitle}
                    onChange={(e) => setNewTopicTitle(e.target.value)}
                    placeholder="Add a major Topic (e.g., Chapter 3: Graph Algorithms)..."
                    className="retro-input flex-1 min-w-[200px] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={10}
                    step={15}
                    value={newTopicMins}
                    onChange={(e) => setNewTopicMins(e.target.value)}
                    className="retro-input w-24 px-2.5 py-2 text-xs font-mono-retro"
                    title="Estimated minutes"
                  />
                  <RetroButton type="submit" variant="orange" size="sm">
                    <Plus className="w-4 h-4" /> ADD TOPIC
                  </RetroButton>
                </form>
              </div>

              {openSubject.milestones.length === 0 ? (
                <div className="border-2 border-[#090A0F] bg-[#14151B] py-10 text-center space-y-2">
                  <EmptyLedgerSvg className="w-14 h-14 mx-auto" />
                  <MicroLabel className="block">NO TOPICS YET — ADD ONE ABOVE OR CLICK AI GENERATE TOPICS</MicroLabel>
                </div>
              ) : (
                <div className="space-y-3">
                  {openSubject.milestones.map((topic) => {
                    const subtopics = topic.subtopics || [];
                    const subDone = subtopics.filter((st) => st.completed).length;
                    const isExpanded = expandedTopics[topic.id] ?? true;
                    const subInput = subtopicInputs[topic.id] || { title: '', notes: '' };

                    return (
                      <div
                        key={topic.id}
                        className="border-2 border-[#090A0F] bg-[#14151B] overflow-hidden"
                      >
                        <div className="flex flex-wrap items-center gap-2.5 bg-[#161924] px-3.5 py-2.5 border-b-2 border-[#090A0F]">
                          <button
                            type="button"
                            onClick={() => {
                              playClick();
                              setExpandedTopics((prev) => ({ ...prev, [topic.id]: !isExpanded }));
                            }}
                            className="text-[#FCAB20] cursor-pointer shrink-0"
                            aria-label="Expand or collapse sub-topics"
                          >
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateMilestone(topic.id, { completed: !topic.completed });
                              if (!topic.completed) playSuccessChime();
                              await onRefresh();
                            }}
                            className="cursor-pointer shrink-0"
                          >
                            {topic.completed ? (
                              <CheckSquare className="w-4 h-4 text-[#59AC99]" />
                            ) : (
                              <Square className="w-4 h-4 text-[#FCAB20]" />
                            )}
                          </button>

                          <span
                            className={`font-bold text-sm flex-1 min-w-[160px] ${
                              topic.completed ? 'line-through text-[#A3A09A]' : 'text-[#F4EFE6]'
                            }`}
                          >
                            {topic.title}
                          </span>

                          <span className="font-mono-retro text-[10px] px-2 py-0.5 border border-[#090A0F] bg-[#1B1F2B] text-[#A3A09A]">
                            {topic.est_minutes}M
                          </span>

                          <span className="font-mono-retro text-[10px] px-2 py-0.5 border border-[#090A0F] bg-[#3E446E] text-[#F4EFE6]">
                            {subDone}/{subtopics.length} SUB-TOPICS
                          </span>

                          <RetroButton
                            size="sm"
                            variant="yellow"
                            onClick={() => handleAiSubtopics(topic)}
                            disabled={aiBusyId === topic.id}
                          >
                            <Sparkles className="w-3 h-3" />
                            {aiBusyId === topic.id ? '...' : 'AI SUB-TOPICS'}
                          </RetroButton>

                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              await api.deleteMilestone(topic.id);
                              await onRefresh();
                            }}
                            className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer p-1"
                            aria-label="Delete topic"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="p-3.5 space-y-2.5">
                            {subtopics.length > 0 && (
                              <div className="space-y-2 pl-2 border-l-2 border-[#2D324D]">
                                {subtopics.map((st) => (
                                  <div
                                    key={st.id}
                                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 border border-[#2D324D] bg-[#1B1F2B] px-3 py-2"
                                  >
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await api.updateSubtopic(st.id, { completed: !st.completed });
                                        if (!st.completed) playSuccessChime();
                                        await onRefresh();
                                      }}
                                      className="cursor-pointer shrink-0"
                                    >
                                      {st.completed ? (
                                        <CheckSquare className="w-4 h-4 text-[#59AC99]" />
                                      ) : (
                                        <Square className="w-4 h-4 text-[#F56438]" />
                                      )}
                                    </button>
                                    <div className="min-w-0 flex-1">
                                      <div
                                        className={`text-sm ${
                                          st.completed ? 'line-through text-[#A3A09A]' : 'text-[#F4EFE6]'
                                        }`}
                                      >
                                        {st.title}
                                      </div>
                                      {st.notes && (
                                        <div className="font-mono-retro text-[10px] text-[#A3A09A]">
                                          {st.notes}
                                        </div>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        await api.deleteSubtopic(st.id);
                                        await onRefresh();
                                      }}
                                      className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer shrink-0"
                                      aria-label="Delete sub-topic"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                              <input
                                type="text"
                                value={subInput.title}
                                onChange={(e) =>
                                  setSubtopicInputs((prev) => ({
                                    ...prev,
                                    [topic.id]: { ...subInput, title: e.target.value },
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleAddSubtopic(topic.id);
                                  }
                                }}
                                placeholder="Add sub-topic inside this topic..."
                                className="retro-input flex-1 px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                value={subInput.notes}
                                onChange={(e) =>
                                  setSubtopicInputs((prev) => ({
                                    ...prev,
                                    [topic.id]: { ...subInput, notes: e.target.value },
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleAddSubtopic(topic.id);
                                  }
                                }}
                                placeholder="Note / page # (optional)"
                                className="retro-input sm:w-44 px-2.5 py-1.5 text-xs font-mono-retro"
                              />
                              <RetroButton
                                size="sm"
                                variant="teal"
                                onClick={() => void handleAddSubtopic(topic.id)}
                              >
                                <Plus className="w-3.5 h-3.5" /> SUB-TOPIC
                              </RetroButton>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </RetroCard>
      )}

      {/* SUBJECT / SKILL CARDS GRID */}
      {!openSubject && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#FCAB20]" />
              <h2 className="text-xl font-bold tracking-tight">
                SUBJECTS &amp; SKILLS (CLICK ANY CARD TO OPEN)
              </h2>
            </div>
            <div className="flex gap-2">
              {(['all', 'subject', 'skill'] as const).map((f) => (
                <RetroButton
                  key={f}
                  size="sm"
                  variant={filter === f ? 'yellow' : 'surface'}
                  onClick={() => setFilter(f)}
                >
                  {f.toUpperCase()}
                </RetroButton>
              ))}
            </div>
          </div>

          {filteredSubjects.length === 0 ? (
            <RetroCard>
              <div className="flex flex-col items-center py-8">
                <EmptyLedgerSvg className="w-16 h-16 mb-2" />
                <MicroLabel>NO SUBJECTS OR SKILLS YET — ADD ONE BELOW</MicroLabel>
              </div>
            </RetroCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredSubjects.map((sub) => {
                const loggedHours = Math.round((sub.logged_minutes / 60) * 10) / 10;
                const doneTopics = sub.milestones.filter((m) => m.completed).length;
                const totalSubtopics = sub.milestones.reduce((acc, m) => acc + (m.subtopics?.length || 0), 0);
                const doneSubtopics = sub.milestones.reduce(
                  (acc, m) => acc + (m.subtopics?.filter((st) => st.completed).length || 0),
                  0
                );

                return (
                  <RetroCard
                    key={sub.id}
                    accentColor={sub.color}
                    headerLeft={
                      <button
                        type="button"
                        onClick={() => handleOpenSubject(sub.id)}
                        className="flex items-center gap-2.5 text-left cursor-pointer hover:text-[#FCAB20]"
                      >
                        <span
                          className="w-3.5 h-3.5 border-2 border-[#090A0F] shrink-0"
                          style={{ backgroundColor: sub.color }}
                        />
                        <span className="font-bold text-base">{sub.name}</span>
                        <RubberStamp label={sub.kind.toUpperCase()} color={sub.color} tilt="-2deg" />
                      </button>
                    }
                    headerRight={
                      <div className="flex items-center gap-2">
                        <RetroButton
                          size="sm"
                          variant="orange"
                          onClick={() => handleOpenSubject(sub.id)}
                        >
                          <FolderOpen className="w-3.5 h-3.5" /> OPEN
                        </RetroButton>
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            await api.deleteSubject(sub.id);
                            await onRefresh();
                          }}
                          className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer p-1"
                          aria-label={`Delete ${sub.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    }
                  >
                    <div className="space-y-3.5">
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-baseline">
                          <MicroLabel>HOURS LOGGED</MicroLabel>
                          <span className="font-mono-retro text-xs font-bold text-[#F4EFE6]">
                            {loggedHours} / {sub.target_hours} HRS
                          </span>
                        </div>
                        <SegmentedRetroMeter value={loggedHours} max={sub.target_hours} color={sub.color} />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="border-2 border-[#090A0F] bg-[#14151B] px-3 py-2">
                          <MicroLabel>TOPICS</MicroLabel>
                          <div className="font-mono-retro text-sm font-bold text-[#FCAB20]">
                            {doneTopics}/{sub.milestones.length} DONE
                          </div>
                        </div>
                        <div className="border-2 border-[#090A0F] bg-[#14151B] px-3 py-2">
                          <MicroLabel>SUB-TOPICS</MicroLabel>
                          <div className="font-mono-retro text-sm font-bold text-[#59AC99]">
                            {doneSubtopics}/{totalSubtopics} DONE
                          </div>
                        </div>
                      </div>

                      {sub.milestones.slice(0, 3).map((m) => (
                        <div key={m.id} className="flex items-center text-xs gap-2">
                          <span className="font-mono-retro text-[#FCAB20]">
                            {m.completed ? '✓' : '▸'}
                          </span>
                          <span className={m.completed ? 'line-through text-[#A3A09A] truncate' : 'truncate'}>
                            {m.title}
                          </span>
                          <span className="dotted-leader" />
                          <span className="font-mono-retro text-[10px] text-[#A3A09A] shrink-0">
                            {(m.subtopics || []).length} SUBS
                          </span>
                        </div>
                      ))}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-[#2D324D]">
                        <div className="flex items-center gap-1.5">
                          <MicroLabel>LOG:</MicroLabel>
                          {[25, 45].map((m) => (
                            <RetroButton
                              key={m}
                              size="sm"
                              variant="surface"
                              onClick={async () => {
                                await api.logStudySession({
                                  subject_id: sub.id,
                                  date: data.date,
                                  duration_minutes: m,
                                  notes: `Quick ${m}m session`,
                                });
                                playSuccessChime();
                                await onRefresh();
                              }}
                            >
                              +{m}M
                            </RetroButton>
                          ))}
                        </div>
                        <RetroButton
                          size="sm"
                          variant="teal"
                          onClick={() => handleOpenSubject(sub.id)}
                        >
                          OPEN TOPICS &amp; SUB-TOPICS
                        </RetroButton>
                      </div>
                    </div>
                  </RetroCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* FOCUS TAPE DECK + CREATE NEW SUBJECT/SKILL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <RetroCard
            featured
            headerLeft={
              <>
                <Clock className="w-4 h-4 text-[#FCAB20]" />
                <h2 className="font-bold text-base">ANALOG FOCUS TAPE DECK</h2>
              </>
            }
            headerRight={
              <RubberStamp
                label={`TODAY: ${todayMins}/${data.settings.studyDailyGoalMin}M`}
                color="#59AC99"
              />
            }
          >
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-4 flex flex-col items-center justify-center shrink-0 w-full sm:w-52">
                <StudyCassetteSvg className={`w-14 h-14 mb-2 ${running ? 'animate-pulse' : ''}`} />
                <div className="font-mono-retro text-4xl font-bold tracking-widest text-[#FCAB20]">
                  {mins}:{secs}
                </div>
                <div className="flex gap-1.5 mt-3">
                  {[15, 25, 50].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTimerPreset(m)}
                      className={`font-mono-retro text-xs font-bold px-2 py-1 border-2 border-[#090A0F] cursor-pointer ${
                        presetMins === m ? 'bg-[#F56438] text-[#090A0F]' : 'bg-[#1B1F2B] text-[#F4EFE6]'
                      }`}
                    >
                      {m}M
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 w-full space-y-3">
                <div>
                  <MicroLabel className="block mb-1">ACTIVE SUBJECT / SKILL</MicroLabel>
                  <select
                    value={openSubject?.id || selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    className="retro-input w-full px-3 py-2 text-sm"
                  >
                    {data.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.kind.toUpperCase()}] {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <MicroLabel className="block mb-1">SESSION OBJECTIVE</MicroLabel>
                  <input
                    type="text"
                    value={sessionNotes}
                    onChange={(e) => setSessionNotes(e.target.value)}
                    placeholder="What topic or sub-topic are you studying?"
                    className="retro-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <RetroButton
                    variant={running ? 'yellow' : 'orange'}
                    onClick={() => setRunning((r) => !r)}
                  >
                    {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {running ? 'PAUSE' : 'START TAPE'}
                  </RetroButton>
                  <RetroButton variant="surface" onClick={() => setTimerPreset(presetMins)}>
                    <RotateCcw className="w-4 h-4" /> RESET
                  </RetroButton>
                  <RetroButton
                    variant="teal"
                    onClick={handleLogTimerSession}
                    disabled={!(openSubject?.id || selectedSubjectId)}
                  >
                    <CheckSquare className="w-4 h-4" /> LOG TO DB
                  </RetroButton>
                </div>
              </div>
            </div>
          </RetroCard>
        </div>

        <div className="lg:col-span-5">
          <RetroCard
            accentColor="#3E446E"
            headerLeft={
              <>
                <GraduationCap className="w-4 h-4 text-[#FCAB20]" />
                <h2 className="font-bold text-base">NEW SUBJECT OR SKILL</h2>
              </>
            }
          >
            <form onSubmit={handleCreateSubject} className="space-y-3">
              <div>
                <MicroLabel className="block mb-1">TITLE</MicroLabel>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Linear Algebra, Rust Systems, Sanskrit..."
                  className="retro-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <MicroLabel className="block mb-1">TYPE</MicroLabel>
                  <select
                    value={newKind}
                    onChange={(e) => setNewKind(e.target.value as 'subject' | 'skill')}
                    className="retro-input w-full px-2 py-2 text-xs font-mono-retro"
                  >
                    <option value="skill">SKILL</option>
                    <option value="subject">SUBJECT</option>
                  </select>
                </div>
                <div>
                  <MicroLabel className="block mb-1">TARGET HRS</MicroLabel>
                  <input
                    type="number"
                    min={1}
                    value={newTargetHrs}
                    onChange={(e) => setNewTargetHrs(e.target.value)}
                    className="retro-input w-full px-2.5 py-2 text-xs font-mono-retro"
                  />
                </div>
                <div>
                  <MicroLabel className="block mb-1">COLOR</MicroLabel>
                  <select
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="retro-input w-full px-2 py-2 text-xs font-mono-retro"
                  >
                    <option value="#F56438">ORANGE</option>
                    <option value="#FCAB20">YELLOW</option>
                    <option value="#59AC99">TEAL</option>
                    <option value="#E7363C">RED</option>
                    <option value="#3E446E">BLUE</option>
                  </select>
                </div>
              </div>
              <div>
                <MicroLabel className="block mb-1">STUDY PLAN NOTES</MicroLabel>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Resources, textbook, or target outcome..."
                  className="retro-input w-full px-3 py-2 text-sm"
                />
              </div>
              <RetroButton type="submit" variant="orange" className="w-full">
                <Plus className="w-4 h-4" /> ADD TRACK &amp; OPEN WORKSPACE
              </RetroButton>
            </form>
          </RetroCard>
        </div>
      </div>

      {/* 7-DAY TELEMETRY + TODAY'S LOGGED SESSIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6">
          <RetroCard
            accentColor="#FCAB20"
            headerLeft={
              <>
                <BarChart3 className="w-4 h-4 text-[#FCAB20]" />
                <h2 className="font-bold text-base">7-DAY STUDY HOURS TELEMETRY</h2>
              </>
            }
          >
            <RetroBarChart data={studyChartData} unit="m" barColor="#FCAB20" maxOverride={data.settings.studyDailyGoalMin} />
          </RetroCard>
        </div>

        <div className="lg:col-span-6">
          <RetroCard
            accentColor="#59AC99"
            headerLeft={
              <>
                <Clock className="w-4 h-4 text-[#59AC99]" />
                <h2 className="font-bold text-base">SESSION LOG ({data.date})</h2>
              </>
            }
          >
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {data.studySessionsToday.map((s) => (
                <div key={s.id} className="flex items-center gap-2 border-2 border-[#090A0F] bg-[#14151B] px-3 py-2 text-xs">
                  <span className="font-mono-retro font-bold text-[#59AC99] shrink-0">+{s.duration_minutes}M</span>
                  <span className="font-bold truncate">{subjectNameMap[s.subject_id] || 'Track'}</span>
                  <span className="text-[#A3A09A] truncate">— {s.notes || 'Focus block'}</span>
                  <span className="dotted-leader" />
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      await api.deleteStudySession(s.id);
                      await onRefresh();
                    }}
                    className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer shrink-0"
                    aria-label="Delete session"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {data.studySessionsToday.length === 0 && (
                <div className="py-6 text-center font-mono-retro text-xs text-[#A3A09A]">
                  NO STUDY SESSIONS LOGGED FOR {data.date} YET.
                </div>
              )}
            </div>
          </RetroCard>
        </div>
      </div>
    </div>
  );
}
