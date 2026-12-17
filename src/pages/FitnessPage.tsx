import React, { useState } from 'react';
import {
  Dumbbell,
  Flame,
  Utensils,
  Droplets,
  Plus,
  Trash2,
  CheckSquare,
  Square,
  Search,
  Sparkles,
  Activity,
  Copy,
  BarChart3,
} from 'lucide-react';
import type { BootstrapPayload } from '../types';
import { api } from '../api';
import {
  RetroCard,
  RetroButton,
  MicroLabel,
  RubberStamp,
  SegmentedRetroMeter,
  BarbellGaugeSvg,
  RetroBarChart,
} from '../components/RetroPrimitives';
import { playSuccessChime } from '../utils/sound';

interface FitnessPageProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
}

interface AiWorkoutResult {
  engine: string;
  summary: string;
  exercises: Array<{ name: string; muscle_group: string; sets: number; reps: number; weight_kg: number }>;
  cardio?: { activity: string; duration_minutes: number; distance_km: number; calories_burned: number; intensity: string };
}

export function FitnessPage({ data, onRefresh }: FitnessPageProps) {
  const [exName, setExName] = useState('');
  const [exMuscle, setExMuscle] = useState('CHEST');
  const [exSets, setExSets] = useState('4');
  const [exReps, setExReps] = useState('10');
  const [exWeight, setExWeight] = useState('20');

  const [cardioAct, setCardioAct] = useState('');
  const [cardioMins, setCardioMins] = useState('30');
  const [cardioDist, setCardioDist] = useState('3.0');
  const [cardioCal, setCardioCal] = useState('240');
  const [cardioInt, setCardioInt] = useState('MODERATE');

  const [mealType, setMealType] = useState('DINNER');
  const [mealName, setMealName] = useState('');
  const [mealCal, setMealCal] = useState('');
  const [mealPro, setMealPro] = useState('');
  const [mealCarbs, setMealCarbs] = useState('');
  const [mealFat, setMealFat] = useState('');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<
    Array<{ name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number; source: string }>
  >([]);
  const [lookupBusy, setLookupBusy] = useState(false);

  const [aiWorkout, setAiWorkout] = useState<AiWorkoutResult | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const [weightInput, setWeightInput] = useState(
    data.fitness.metrics.weight_kg ? String(data.fitness.metrics.weight_kg) : ''
  );

  const caloriesIn = data.fitness.meals.reduce((s, m) => s + m.calories, 0);
  const proteinIn = Math.round(data.fitness.meals.reduce((s, m) => s + m.protein_g, 0));
  const carbsIn = Math.round(data.fitness.meals.reduce((s, m) => s + m.carbs_g, 0));
  const fatIn = Math.round(data.fitness.meals.reduce((s, m) => s + m.fat_g, 0));
  const caloriesBurned = data.fitness.cardio.reduce((s, c) => s + c.calories_burned, 0);
  const netCalories = caloriesIn - caloriesBurned;
  const remainingCalories = data.settings.calorieTarget - caloriesIn;

  const handleAddExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exName.trim()) return;
    await api.addExercise({
      date: data.date,
      name: exName.trim(),
      muscle_group: exMuscle,
      sets: Number(exSets) || 3,
      reps: Number(exReps) || 10,
      weight_kg: Number(exWeight) || 0,
    });
    setExName('');
    await onRefresh();
  };

  const handleAddCardio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardioAct.trim()) return;
    await api.addCardio({
      date: data.date,
      activity: cardioAct.trim(),
      duration_minutes: Number(cardioMins) || 30,
      distance_km: Number(cardioDist) || 0,
      calories_burned: Number(cardioCal) || 200,
      intensity: cardioInt,
    });
    playSuccessChime();
    setCardioAct('');
    await onRefresh();
  };

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim()) return;
    await api.addMeal({
      date: data.date,
      meal_type: mealType,
      name: mealName.trim(),
      calories: Number(mealCal) || 0,
      protein_g: Number(mealPro) || 0,
      carbs_g: Number(mealCarbs) || 0,
      fat_g: Number(mealFat) || 0,
    });
    playSuccessChime();
    setMealName('');
    setMealCal('');
    setMealPro('');
    setMealCarbs('');
    setMealFat('');
    setLookupResults([]);
    await onRefresh();
  };

  const handleNutritionLookup = async (customQuery?: string) => {
    const q = (customQuery ?? (lookupQuery.trim() || mealName.trim())).trim();
    if (!q) return;
    if (customQuery) setLookupQuery(customQuery);
    setLookupBusy(true);
    try {
      const res = await api.lookupNutrition(q);
      setLookupResults(res.items || []);
    } finally {
      setLookupBusy(false);
    }
  };

  const handleQuickLogLookup = async (item: (typeof lookupResults)[0]) => {
    await api.addMeal({
      date: data.date,
      meal_type: mealType,
      name: item.name,
      calories: item.calories,
      protein_g: item.protein_g,
      carbs_g: item.carbs_g,
      fat_g: item.fat_g,
    });
    playSuccessChime();
    setLookupResults([]);
    setLookupQuery('');
    await onRefresh();
  };

  const applyNutritionItem = (item: (typeof lookupResults)[0]) => {
    setMealName(item.name);
    setMealCal(String(item.calories));
    setMealPro(String(item.protein_g));
    setMealCarbs(String(item.carbs_g));
    setMealFat(String(item.fat_g));
    setLookupResults([]);
  };

  const handleAiWorkout = async () => {
    setAiBusy(true);
    try {
      const res = await api.aiAssist({
        mode: 'workout_plan',
        prompt: `Return JSON { "summary": string, "exercises": [{"name": string, "muscle_group": string, "sets": number, "reps": number, "weight_kg": number}], "cardio": {"activity": string, "duration_minutes": number, "distance_km": number, "calories_burned": number, "intensity": "MODERATE"} } for ${data.date}.`,
        context: { exercises: data.fitness.exercises, cardio: data.fitness.cardio },
      });
      const cleaned = res.text.replace(/```json|```/g, '').trim();
      try {
        const parsed = JSON.parse(cleaned);
        setAiWorkout({
          engine: res.engine,
          summary: parsed.summary || res.text,
          exercises: Array.isArray(parsed.exercises) ? parsed.exercises : [],
          cardio: parsed.cardio,
        });
      } catch {
        setAiWorkout({ engine: res.engine, summary: res.text, exercises: [] });
      }
      playSuccessChime();
    } finally {
      setAiBusy(false);
    }
  };

  const handleApplyAiWorkout = async () => {
    if (!aiWorkout) return;
    await api.addWorkoutBatch(data.date, aiWorkout.exercises, aiWorkout.cardio);
    playSuccessChime();
    setAiWorkout(null);
    await onRefresh();
  };

  const handleCopyPrevious = async () => {
    const res = await api.copyPreviousWorkout(data.date);
    if (res.copied > 0) playSuccessChime();
    await onRefresh();
  };

  const handleWater = async (delta: number) => {
    const next = Math.max(0, data.fitness.metrics.water_ml + delta);
    await api.saveMetrics(data.date, { water_ml: next });
    await onRefresh();
  };

  const handleSaveWeight = async () => {
    if (!weightInput) return;
    await api.saveMetrics(data.date, { weight_kg: Number(weightInput) });
    playSuccessChime();
    await onRefresh();
  };

  const calorieChartData = data.trends.map((t) => ({
    label: t.label,
    value: t.caloriesIn,
    highlight: t.date === data.date,
  }));

  return (
    <div className="space-y-6">
      <RetroCard
        featured
        headerLeft={
          <>
            <Flame className="w-4 h-4 text-[#F56438]" />
            <h2 className="font-bold text-base">CALORIE, MACRO &amp; HYDRATION TELEMETRY</h2>
          </>
        }
        headerRight={
          <div className="flex flex-wrap items-center gap-2">
            <RubberStamp
              label={remainingCalories >= 0 ? `${remainingCalories} KCAL LEFT` : `${Math.abs(remainingCalories)} OVER`}
              color={remainingCalories >= 0 ? '#59AC99' : '#E7363C'}
            />
            <RetroButton size="sm" variant="surface" onClick={handleCopyPrevious}>
              <Copy className="w-3.5 h-3.5" /> COPY PREV
            </RetroButton>
            <RetroButton size="sm" variant="yellow" onClick={handleAiWorkout} disabled={aiBusy}>
              <Sparkles className="w-3.5 h-3.5" /> {aiBusy ? 'GENERATING...' : 'AI SPLIT'}
            </RetroButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-3 flex items-center gap-3 border-2 border-[#090A0F] bg-[#14151B] p-3">
            <BarbellGaugeSvg className="w-12 h-12 shrink-0" />
            <div>
              <MicroLabel>NET CALORIES</MicroLabel>
              <div className="font-mono-retro text-2xl font-bold text-[#FCAB20]">{netCalories}</div>
              <div className="font-mono-retro text-[11px] text-[#A3A09A]">
                {caloriesIn} IN − {caloriesBurned} CARDIO
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5 space-y-1.5">
              <MicroLabel>CALORIES</MicroLabel>
              <div className="font-mono-retro text-sm font-bold text-[#F56438]">
                {caloriesIn}/{data.settings.calorieTarget}
              </div>
              <SegmentedRetroMeter value={caloriesIn} max={data.settings.calorieTarget} color="#F56438" segments={6} />
            </div>
            <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5 space-y-1.5">
              <MicroLabel>PROTEIN</MicroLabel>
              <div className="font-mono-retro text-sm font-bold text-[#59AC99]">
                {proteinIn}/{data.settings.proteinTarget}G
              </div>
              <SegmentedRetroMeter value={proteinIn} max={data.settings.proteinTarget} color="#59AC99" segments={6} />
            </div>
            <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5 space-y-1.5">
              <MicroLabel>CARBS</MicroLabel>
              <div className="font-mono-retro text-sm font-bold text-[#FCAB20]">
                {carbsIn}/{data.settings.carbsTarget}G
              </div>
              <SegmentedRetroMeter value={carbsIn} max={data.settings.carbsTarget} color="#FCAB20" segments={6} />
            </div>
            <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5 space-y-1.5">
              <MicroLabel>FAT</MicroLabel>
              <div className="font-mono-retro text-sm font-bold text-[#E7363C]">
                {fatIn}/{data.settings.fatTarget}G
              </div>
              <SegmentedRetroMeter value={fatIn} max={data.settings.fatTarget} color="#E7363C" segments={6} />
            </div>
          </div>

          <div className="lg:col-span-3 border-2 border-[#090A0F] bg-[#14151B] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono-retro text-xs font-bold text-[#59AC99]">
                <Droplets className="w-3.5 h-3.5" /> {data.fitness.metrics.water_ml}/{data.settings.waterTargetMl} ML
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => handleWater(250)}
                  className="retro-btn bg-[#59AC99] text-[#090A0F] px-1.5 py-0.5 font-mono-retro text-[10px] font-bold cursor-pointer"
                >
                  +250
                </button>
                <button
                  type="button"
                  onClick={() => handleWater(500)}
                  className="retro-btn bg-[#FCAB20] text-[#090A0F] px-1.5 py-0.5 font-mono-retro text-[10px] font-bold cursor-pointer"
                >
                  +500
                </button>
              </div>
            </div>
            <div className="flex gap-1.5 items-center pt-1">
              <input
                type="number"
                step="0.1"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="kg"
                className="retro-input w-20 px-2 py-1 text-xs font-mono-retro"
              />
              <RetroButton size="sm" variant="surface" onClick={handleSaveWeight}>
                LOG KG
              </RetroButton>
            </div>
          </div>
        </div>

        {aiWorkout && (
          <div className="mt-4 border-2 border-[#090A0F] bg-[#14151B] p-3.5 space-y-2">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <MicroLabel className="text-[#FCAB20]">AI TRAINING SPLIT ({aiWorkout.engine})</MicroLabel>
              <div className="flex gap-2">
                {aiWorkout.exercises.length > 0 && (
                  <RetroButton size="sm" variant="teal" onClick={handleApplyAiWorkout}>
                    <Plus className="w-3.5 h-3.5" /> LOAD WORKOUT TO TODAY
                  </RetroButton>
                )}
                <button
                  type="button"
                  onClick={() => setAiWorkout(null)}
                  className="font-mono-retro text-[10px] text-[#A3A09A] cursor-pointer"
                >
                  [CLOSE]
                </button>
              </div>
            </div>
            <p className="text-xs text-[#F4EFE6]">{aiWorkout.summary}</p>
            {aiWorkout.exercises.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {aiWorkout.exercises.map((ex, i) => (
                  <div key={i} className="border border-[#2D324D] bg-[#1B1F2B] p-2 text-xs">
                    <div className="font-bold">{ex.name}</div>
                    <div className="font-mono-retro text-[10px] text-[#FCAB20]">
                      {ex.sets}×{ex.reps} @ {ex.weight_kg}KG • {ex.muscle_group}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </RetroCard>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 space-y-6">
          <RetroCard
            accentColor="#F56438"
            headerLeft={
              <>
                <Utensils className="w-4 h-4 text-[#F56438]" />
                <h2 className="font-bold text-base">MEAL PLANNER &amp; NUTRITION API</h2>
              </>
            }
          >
            <div className="border-2 border-[#090A0F] bg-[#14151B] p-3 mb-4 space-y-2.5">
              <MicroLabel className="block">AI INDIAN &amp; HOME MEAL CALORIE SEARCH</MicroLabel>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void handleNutritionLookup()}
                  placeholder="e.g., 2 roti + 1 bowl dal tadka + 100g paneer, masala dosa, poha..."
                  className="retro-input flex-1 px-3 py-1.5 text-sm"
                />
                <RetroButton size="sm" variant="yellow" onClick={() => void handleNutritionLookup()} disabled={lookupBusy}>
                  <Sparkles className="w-3.5 h-3.5" /> {lookupBusy ? 'SEARCHING...' : 'AI SEARCH'}
                </RetroButton>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['2 roti + 1 dal', 'Masala dosa', 'Poha + chai', '150g paneer bhurji', 'Rajma chawal', '3 boiled eggs'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void handleNutritionLookup(chip)}
                    className="retro-btn bg-[#1B1F2B] hover:border-[#FCAB20] px-2 py-0.5 font-mono-retro text-[10px] text-[#A3A09A] hover:text-[#FCAB20] cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              {lookupResults.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {lookupResults.map((item, idx) => (
                    <div
                      key={idx}
                      className="border-2 border-[#090A0F] bg-[#1B1F2B] p-2.5 space-y-1.5"
                    >
                      <div className="flex justify-between items-center text-xs font-bold gap-2">
                        <span className="truncate">{item.name}</span>
                        <span className="font-mono-retro text-[#FCAB20] shrink-0">
                          {item.calories} KCAL
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-mono-retro text-[10px] text-[#A3A09A]">
                          P:{item.protein_g}g • C:{item.carbs_g}g • F:{item.fat_g}g — {item.source}
                        </div>
                        <div className="flex gap-1.5">
                          <RetroButton size="sm" variant="surface" onClick={() => applyNutritionItem(item)}>
                            FILL FORM
                          </RetroButton>
                          <RetroButton size="sm" variant="teal" onClick={() => void handleQuickLogLookup(item)}>
                            <Plus className="w-3 h-3" /> LOG NOW
                          </RetroButton>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {data.fitness.recentMeals.length > 0 && (
              <div className="mb-4">
                <MicroLabel className="block mb-1.5">1-CLICK RECENT MEAL PRESETS</MicroLabel>
                <div className="flex flex-wrap gap-1.5">
                  {data.fitness.recentMeals.slice(0, 4).map((rm, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={async () => {
                        await api.addMeal({ ...rm, date: data.date });
                        playSuccessChime();
                        await onRefresh();
                      }}
                      className="retro-btn bg-[#14151B] hover:border-[#FCAB20] px-2 py-1 text-[11px] font-mono-retro text-[#F4EFE6] cursor-pointer"
                    >
                      + {rm.name.slice(0, 22)} ({rm.calories})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleAddMeal} className="space-y-2.5 mb-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value)}
                  className="retro-input px-2.5 py-2 text-xs font-mono-retro"
                >
                  <option value="BREAKFAST">BREAKFAST</option>
                  <option value="LUNCH">LUNCH</option>
                  <option value="DINNER">DINNER</option>
                  <option value="SNACK">SNACK</option>
                  <option value="PRE-WORKOUT">PRE-WORKOUT</option>
                  <option value="POST-WORKOUT">POST-WORKOUT</option>
                </select>
                <input
                  type="text"
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  placeholder="Meal name..."
                  className="retro-input sm:col-span-2 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-5 gap-2">
                <input
                  type="number"
                  value={mealCal}
                  onChange={(e) => setMealCal(e.target.value)}
                  placeholder="Kcal"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <input
                  type="number"
                  value={mealPro}
                  onChange={(e) => setMealPro(e.target.value)}
                  placeholder="Pro g"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <input
                  type="number"
                  value={mealCarbs}
                  onChange={(e) => setMealCarbs(e.target.value)}
                  placeholder="Carb g"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <input
                  type="number"
                  value={mealFat}
                  onChange={(e) => setMealFat(e.target.value)}
                  placeholder="Fat g"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <RetroButton type="submit" variant="orange" size="sm">
                  <Plus className="w-3.5 h-3.5" /> LOG
                </RetroButton>
              </div>
            </form>

            <div className="space-y-2 max-h-[270px] overflow-y-auto pr-1">
              {data.fitness.meals.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-2 border-2 border-[#090A0F] bg-[#14151B] px-3 py-2"
                >
                  <span className="font-mono-retro text-[10px] font-bold px-1.5 py-0.5 bg-[#3E446E] border border-[#090A0F] shrink-0">
                    {m.meal_type}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{m.name}</div>
                    <div className="font-mono-retro text-[10px] text-[#A3A09A]">
                      P:{m.protein_g}g • C:{m.carbs_g}g • F:{m.fat_g}g
                    </div>
                  </div>
                  <span className="font-mono-retro text-xs font-bold text-[#FCAB20] shrink-0">
                    {m.calories} KCAL
                  </span>
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      await api.deleteMeal(m.id);
                      await onRefresh();
                    }}
                    className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer"
                    aria-label="Delete meal"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {data.fitness.meals.length === 0 && (
                <div className="py-6 text-center font-mono-retro text-xs text-[#A3A09A]">
                  NO MEALS LOGGED FOR {data.date}
                </div>
              )}
            </div>
          </RetroCard>

          <RetroCard
            accentColor="#E7363C"
            headerLeft={
              <>
                <BarChart3 className="w-4 h-4 text-[#E7363C]" />
                <h2 className="font-bold text-base">7-DAY CALORIE INTAKE TELEMETRY</h2>
              </>
            }
          >
            <RetroBarChart data={calorieChartData} barColor="#E7363C" maxOverride={data.settings.calorieTarget} />
          </RetroCard>
        </div>

        <div className="xl:col-span-6 space-y-6">
          <RetroCard
            accentColor="#FCAB20"
            headerLeft={
              <>
                <Dumbbell className="w-4 h-4 text-[#FCAB20]" />
                <h2 className="font-bold text-base">STRENGTH &amp; EXERCISE PLANNER</h2>
              </>
            }
          >
            <form onSubmit={handleAddExercise} className="space-y-2 mb-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={exName}
                  onChange={(e) => setExName(e.target.value)}
                  placeholder="Exercise (e.g., Bench Press)..."
                  className="retro-input sm:col-span-2 px-3 py-2 text-sm"
                />
                <select
                  value={exMuscle}
                  onChange={(e) => setExMuscle(e.target.value)}
                  className="retro-input px-2 py-2 text-xs font-mono-retro"
                >
                  <option value="CHEST">CHEST</option>
                  <option value="BACK">BACK</option>
                  <option value="LEGS">LEGS</option>
                  <option value="SHOULDERS">SHOULDERS</option>
                  <option value="ARMS">ARMS</option>
                  <option value="CORE">CORE</option>
                </select>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <input
                  type="number"
                  value={exSets}
                  onChange={(e) => setExSets(e.target.value)}
                  placeholder="Sets"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <input
                  type="number"
                  value={exReps}
                  onChange={(e) => setExReps(e.target.value)}
                  placeholder="Reps"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <input
                  type="number"
                  step="0.5"
                  value={exWeight}
                  onChange={(e) => setExWeight(e.target.value)}
                  placeholder="Kg"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <RetroButton type="submit" variant="yellow" size="sm">
                  <Plus className="w-3.5 h-3.5" /> ADD
                </RetroButton>
              </div>
            </form>

            <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
              {data.fitness.exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2 border-2 border-[#090A0F] bg-[#14151B] px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateExercise(ex.id, { completed: !ex.completed });
                      if (!ex.completed) playSuccessChime();
                      await onRefresh();
                    }}
                    className="cursor-pointer shrink-0"
                  >
                    {ex.completed ? (
                      <CheckSquare className="w-4 h-4 text-[#59AC99]" />
                    ) : (
                      <Square className="w-4 h-4 text-[#FCAB20]" />
                    )}
                  </button>
                  <span className={`text-sm truncate ${ex.completed ? 'line-through text-[#A3A09A]' : ''}`}>
                    {ex.name}
                  </span>
                  <span className="dotted-leader" />
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await api.updateExercise(ex.id, { weight_kg: Math.max(0, ex.weight_kg - 2.5) });
                        await onRefresh();
                      }}
                      className="px-1 font-mono-retro text-[10px] border border-[#090A0F] bg-[#1B1F2B] cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-mono-retro text-[11px] text-[#FCAB20]">
                      {ex.sets}×{ex.reps} @ {ex.weight_kg}KG
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.updateExercise(ex.id, { weight_kg: ex.weight_kg + 2.5 });
                        await onRefresh();
                      }}
                      className="px-1 font-mono-retro text-[10px] border border-[#090A0F] bg-[#1B1F2B] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <span className="font-mono-retro text-[10px] px-1.5 py-0.5 bg-[#3E446E] border border-[#090A0F] shrink-0">
                    {ex.muscle_group}
                  </span>
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      await api.deleteExercise(ex.id);
                      await onRefresh();
                    }}
                    className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer"
                    aria-label="Delete exercise"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {data.fitness.exercises.length === 0 && (
                <div className="py-6 text-center font-mono-retro text-xs text-[#A3A09A]">
                  NO EXERCISES LOGGED TODAY — CLICK &ldquo;COPY PREV&rdquo; OR &ldquo;AI SPLIT&rdquo;.
                </div>
              )}
            </div>
          </RetroCard>

          <RetroCard
            accentColor="#59AC99"
            headerLeft={
              <>
                <Activity className="w-4 h-4 text-[#59AC99]" />
                <h2 className="font-bold text-base">CARDIO &amp; CONDITIONING LOG</h2>
              </>
            }
          >
            <form onSubmit={handleAddCardio} className="space-y-2 mb-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={cardioAct}
                  onChange={(e) => setCardioAct(e.target.value)}
                  placeholder="Activity (Run, Cycling, Row)..."
                  className="retro-input sm:col-span-2 px-3 py-2 text-sm"
                />
                <select
                  value={cardioInt}
                  onChange={(e) => setCardioInt(e.target.value)}
                  className="retro-input px-2 py-2 text-xs font-mono-retro"
                >
                  <option value="LOW">LOW (ZONE 1)</option>
                  <option value="MODERATE">MODERATE (ZONE 2)</option>
                  <option value="HIIT">HIIT / MAX</option>
                </select>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <input
                  type="number"
                  value={cardioMins}
                  onChange={(e) => setCardioMins(e.target.value)}
                  placeholder="Mins"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <input
                  type="number"
                  step="0.1"
                  value={cardioDist}
                  onChange={(e) => setCardioDist(e.target.value)}
                  placeholder="Km"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <input
                  type="number"
                  value={cardioCal}
                  onChange={(e) => setCardioCal(e.target.value)}
                  placeholder="Kcal"
                  className="retro-input px-2 py-1.5 text-xs font-mono-retro"
                />
                <RetroButton type="submit" variant="teal" size="sm">
                  <Plus className="w-3.5 h-3.5" /> LOG
                </RetroButton>
              </div>
            </form>

            <div className="space-y-2">
              {data.fitness.cardio.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-2 border-2 border-[#090A0F] bg-[#14151B] px-3 py-2"
                >
                  <span className="text-sm font-semibold truncate">{c.activity}</span>
                  <span className="dotted-leader" />
                  <span className="font-mono-retro text-xs text-[#59AC99] shrink-0">
                    {c.duration_minutes}M • {c.distance_km}KM • -{c.calories_burned} KCAL
                  </span>
                  <RubberStamp label={c.intensity} color="#59AC99" tilt="-2deg" />
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      await api.deleteCardio(c.id);
                      await onRefresh();
                    }}
                    className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer"
                    aria-label="Delete cardio"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {data.fitness.cardio.length === 0 && (
                <div className="py-4 text-center font-mono-retro text-xs text-[#A3A09A]">
                  NO CARDIO LOGGED FOR {data.date}
                </div>
              )}
            </div>
          </RetroCard>
        </div>
      </div>
    </div>
  );
}
