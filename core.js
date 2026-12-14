(function (global) {
  "use strict";

  const REPORT_TYPES = {
    weekly: { label: "周报", days: 7 },
    biweekly: { label: "双周报", days: 14 },
    monthly: { label: "月报", days: 30 },
  };

  const FOOD_DB = [
    { aliases: ["蛋白棒"], baseQty: 1, kcal: 210, protein: 20, carbs: 18, fat: 7, unit: "根", kind: "count" },
    { aliases: ["蛋白粉"], baseQty: 1, kcal: 120, protein: 24, carbs: 3, fat: 2, unit: "勺", kind: "count" },
    { aliases: ["牛奶", "纯牛奶"], baseQty: 250, kcal: 155, protein: 8, carbs: 12, fat: 8, unit: "ml", kind: "volume" },
    { aliases: ["酸奶"], baseQty: 200, kcal: 140, protein: 7, carbs: 18, fat: 4, unit: "g", kind: "weight" },
    { aliases: ["鸡蛋", "水煮蛋"], baseQty: 1, kcal: 72, protein: 6, carbs: 0, fat: 5, unit: "个", kind: "count" },
    { aliases: ["米饭", "白饭"], baseQty: 1, kcal: 230, protein: 5, carbs: 50, fat: 1, unit: "碗", kind: "count" },
    { aliases: ["面条", "面"], baseQty: 1, kcal: 420, protein: 14, carbs: 75, fat: 8, unit: "碗", kind: "count" },
    { aliases: ["燕麦"], baseQty: 50, kcal: 190, protein: 7, carbs: 33, fat: 4, unit: "g", kind: "weight" },
    { aliases: ["面包", "吐司"], baseQty: 1, kcal: 90, protein: 3, carbs: 16, fat: 2, unit: "片", kind: "count" },
    { aliases: ["寿司"], baseQty: 1, kcal: 520, protein: 18, carbs: 80, fat: 14, unit: "份", kind: "count" },
    { aliases: ["鸡胸", "鸡胸肉"], baseQty: 100, kcal: 165, protein: 31, carbs: 0, fat: 4, unit: "g", kind: "weight" },
    { aliases: ["牛肉"], baseQty: 100, kcal: 220, protein: 26, carbs: 0, fat: 13, unit: "g", kind: "weight" },
    { aliases: ["鱼", "鱼肉"], baseQty: 100, kcal: 140, protein: 22, carbs: 0, fat: 5, unit: "g", kind: "weight" },
    { aliases: ["虾", "河虾", "炒河虾"], baseQty: 100, kcal: 110, protein: 22, carbs: 2, fat: 2, unit: "g", kind: "weight" },
    { aliases: ["豆腐"], baseQty: 100, kcal: 90, protein: 9, carbs: 3, fat: 5, unit: "g", kind: "weight" },
    { aliases: ["鱼香茄子"], baseQty: 1, kcal: 320, protein: 5, carbs: 28, fat: 21, unit: "份", kind: "count" },
    { aliases: ["沙拉"], baseQty: 1, kcal: 220, protein: 8, carbs: 18, fat: 12, unit: "份", kind: "count" },
    { aliases: ["香蕉"], baseQty: 1, kcal: 105, protein: 1, carbs: 27, fat: 0, unit: "根", kind: "count" },
    { aliases: ["苹果"], baseQty: 1, kcal: 95, protein: 0, carbs: 25, fat: 0, unit: "个", kind: "count" },
    { aliases: ["啤酒"], baseQty: 500, kcal: 215, protein: 2, carbs: 18, fat: 0, unit: "ml", kind: "volume" },
  ];

  const CN_NUMBERS = {
    零: 0,
    一: 1,
    二: 2,
    两: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10,
    半: 0.5,
  };

  const MEAL_SOURCE_LABELS = {
    lunch: "午餐",
    dinner: "晚餐",
    lateNight: "宵夜",
  };

  const MEAL_SOURCE_VALUES = new Set(["外卖", "外食", "家常"]);
  const PLACEHOLDER_TEXTS = new Set(["未记录", "--"]);

  function todayISO() {
    return toISODate(new Date());
  }

  function toISODate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function parseDate(iso) {
    const [year, month, day] = String(iso || "").split("-").map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
  }

  function addDays(iso, days) {
    const date = parseDate(iso);
    if (!date) return todayISO();
    date.setDate(date.getDate() + days);
    return toISODate(date);
  }

  function formatDateCn(iso) {
    const date = parseDate(iso);
    if (!date) return iso || "";
    return `${date.getFullYear()}.${date.getMonth() + 1}.${date.getDate()}`;
  }

  function toNumber(value) {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : null;
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed) return null;
      const num = Number(trimmed);
      return Number.isFinite(num) ? num : null;
    }
    return null;
  }

  function isValidMetricValue(field, value) {
    if (!Number.isFinite(value)) return false;
    switch (field) {
      case "weight":
        return value > 0;
      case "sleepHours":
        return value >= 0 && value <= 24;
      case "sleepQuality":
      case "stress":
      case "trainingRpe":
        return value >= 1 && value <= 10;
      case "steps":
        return value >= 0;
      default:
        return true;
    }
  }

  function round(value, digits = 1) {
    if (!Number.isFinite(value)) return null;
    const base = 10 ** digits;
    const adjusted = value + (value >= 0 ? Number.EPSILON : -Number.EPSILON);
    const result = Math.round(adjusted * base) / base;
    return Object.is(result, -0) ? 0 : result;
  }

  function average(values, digits = 1) {
    const nums = values.filter((value) => Number.isFinite(value));
    if (!nums.length) return null;
    return round(nums.reduce((sum, value) => sum + value, 0) / nums.length, digits);
  }

  function escapeRegExp(text) {
    return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function parseCnNumber(text) {
    const value = String(text || "").trim();
    if (!value) return null;
    if (/^\d+(\.\d+)?$/.test(value)) return Number(value);
    if (value === "半") return 0.5;
    if (value.includes("十")) {
      const [left, right] = value.split("十");
      const tens = left ? CN_NUMBERS[left] || 0 : 1;
      const ones = right ? CN_NUMBERS[right] || 0 : 0;
      return tens * 10 + ones;
    }
    if (Object.prototype.hasOwnProperty.call(CN_NUMBERS, value)) return CN_NUMBERS[value];
    return null;
  }

  function getQuantity(fragment, food, alias) {
    const text = String(fragment || "");
    if (food.kind === "volume") {
      const volumeMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:ml|毫升)/i);
      if (volumeMatch) return Number(volumeMatch[1]) / food.baseQty;
    }
    if (food.kind === "weight") {
      const weightMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:g|克)/i);
      if (weightMatch) return Number(weightMatch[1]) / food.baseQty;
    }

    const qtyPattern = "([\\d.]+|[一二两三四五六七八九十半]+)";
    const unitPattern = "(?:个|颗|只|份|根|条|块|片|碗|杯|瓶|勺)?";
    const escapedAlias = escapeRegExp(alias);
    const before = text.match(new RegExp(`${qtyPattern}\\s*${unitPattern}\\s*${escapedAlias}`));
    if (before) {
      const parsed = parseCnNumber(before[1]);
      if (parsed !== null) return parsed;
    }
    const after = text.match(new RegExp(`${escapedAlias}\\s*${qtyPattern}\\s*${unitPattern}`));
    if (after) {
      const parsed = parseCnNumber(after[1]);
      if (parsed !== null) return parsed;
    }
    return 1;
  }

  function splitFoodFragments(text) {
    return String(text || "")
      .replace(/\r/g, "\n")
      .split(/[\n,，、;；]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function estimateNutrition(text) {
    const fragments = splitFoodFragments(text);
    const matched = [];
    const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };

    fragments.forEach((fragment) => {
      let bestMatch = null;
      for (const food of FOOD_DB) {
        for (const alias of food.aliases) {
          if (!fragment.includes(alias)) continue;
          if (!bestMatch || alias.length > bestMatch.alias.length) {
            bestMatch = { food, alias };
          }
        }
      }
      if (bestMatch) {
        const { food, alias } = bestMatch;
        const quantity = getQuantity(fragment, food, alias);
        totals.calories += food.kcal * quantity;
        totals.protein += food.protein * quantity;
        totals.carbs += food.carbs * quantity;
        totals.fat += food.fat * quantity;
        matched.push({
          name: food.aliases[0],
          quantity: round(quantity, 2),
          unit: food.unit,
          calories: Math.round(food.kcal * quantity),
          protein: round(food.protein * quantity, 1),
        });
      }
    });

    return {
      calories: Math.round(totals.calories),
      protein: round(totals.protein, 1) || 0,
      carbs: round(totals.carbs, 1) || 0,
      fat: round(totals.fat, 1) || 0,
      matched,
      unmatchedCount: Math.max(0, fragments.length - matched.length),
      confidence: fragments.length ? round(matched.length / fragments.length, 2) : 0,
    };
  }

  function parseSetLine(line) {
    const text = String(line || "").trim();
    const weighted = text.match(/^(\d+(?:\.\d+)?)\s*(?:kg|公斤|千克)?\s*[x×*]\s*(\d+)(?:\s*[x×*]\s*(\d+))?$/i);
    if (weighted) {
      const weight = Number(weighted[1]);
      const reps = Number(weighted[2]);
      const repeat = weighted[3] ? Number(weighted[3]) : 1;
      return Array.from({ length: Math.max(1, repeat) }, () => ({ weight, reps, volume: weight * reps }));
    }
    const repsOnly = text.match(/^(\d+)\s*(?:次|reps?)?$/i);
    if (repsOnly) {
      const reps = Number(repsOnly[1]);
      return [{ weight: null, reps, volume: 0 }];
    }
    return null;
  }

  function isSessionLabel(line) {
    return /^(push|pull|legs?|upper|lower|full body|胸|背|腿|肩|手臂|有氧|休息)$/i.test(String(line || "").trim());
  }

  function parseWorkout(text) {
    const lines = String(text || "")
      .replace(/\r/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const exercises = [];
    const sessionLabels = [];
    let current = null;

    lines.forEach((line) => {
      const sets = parseSetLine(line);
      if (sets && current) {
        current.sets.push(...sets);
        return;
      }
      if (isSessionLabel(line)) {
        sessionLabels.push(line);
        current = null;
        return;
      }
      current = { name: line, sets: [] };
      exercises.push(current);
    });

    const totalSets = exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
    const totalVolume = exercises.reduce(
      (sum, exercise) => sum + exercise.sets.reduce((itemSum, set) => itemSum + (set.volume || 0), 0),
      0
    );

    return {
      sessionLabels,
      exercises: exercises.filter((exercise) => exercise.sets.length || exercise.name),
      totalSets,
      totalVolume: Math.round(totalVolume),
    };
  }

  function setsToText(sets) {
    return sets
      .map((set) => {
        if (Number.isFinite(set.weight)) return `${set.weight}x${set.reps}`;
        return `${set.reps}次`;
      })
      .join(" / ");
  }

  function normalizeMealSources(record) {
    const sources = record.mealSources && typeof record.mealSources === "object" ? record.mealSources : {};
    const normalizeSource = (key, fallbackKey) => {
      const value = sources[key] || record[fallbackKey] || "";
      return MEAL_SOURCE_VALUES.has(value) ? value : "";
    };
    return {
      lunch: normalizeSource("lunch", "lunchSource"),
      dinner: normalizeSource("dinner", "dinnerSource"),
      lateNight: normalizeSource("lateNight", "lateNightSource"),
    };
  }

  function parseLegacyMealTexts(text) {
    const raw = String(text || "").trim();
    const parsed = { lunch: "", dinner: "", lateNight: "" };
    if (!raw) return parsed;

    const mealMap = { 午餐: "lunch", 晚餐: "dinner", 宵夜: "lateNight", 夜宵: "lateNight" };
    const pattern = /(午餐|晚餐|宵夜|夜宵)\s*[：:]\s*([\s\S]*?)(?=\n?\s*(?:午餐|晚餐|宵夜|夜宵)\s*[：:]|$)/g;
    let matched = false;
    let match = pattern.exec(raw);
    while (match) {
      matched = true;
      const key = mealMap[match[1]];
      parsed[key] = [parsed[key], match[2].trim()].filter(Boolean).join("\n");
      match = pattern.exec(raw);
    }
    if (!matched) parsed.dinner = raw;
    return parsed;
  }

  function normalizeMealTexts(record) {
    const texts = record.mealTexts && typeof record.mealTexts === "object" ? record.mealTexts : {};
    const normalizeText = (key, fallbackKey) => String(texts[key] || record[fallbackKey] || "").trim();
    const normalized = {
      lunch: normalizeText("lunch", "lunchText"),
      dinner: normalizeText("dinner", "dinnerText"),
      lateNight: normalizeText("lateNight", "lateNightText"),
    };
    return Object.values(normalized).some(Boolean) ? normalized : parseLegacyMealTexts(record.dietText);
  }

  function composeDietText(mealTexts, fallbackText = "") {
    const normalized = normalizeMealTexts({ mealTexts });
    const lines = Object.entries(MEAL_SOURCE_LABELS)
      .map(([key, label]) => (normalized[key] ? `${label}：${normalized[key]}` : ""))
      .filter(Boolean);
    if (lines.length) return lines.join("\n");
    const fallbackParsed = parseLegacyMealTexts(fallbackText);
    return Object.values(fallbackParsed).some(Boolean) ? String(fallbackText || "").trim() : "";
  }

  function formatMealSources(mealSources, includeEmpty = false) {
    const normalized = normalizeMealSources({ mealSources });
    const entries = Object.entries(MEAL_SOURCE_LABELS)
      .map(([key, label]) => {
        const value = normalized[key];
        if (!value && !includeEmpty) return "";
        return `${label}：${value || "未记录"}`;
      })
      .filter(Boolean);
    return entries.length ? entries.join("，") : "无";
  }

  function normalizeRecord(record) {
    const source = record && typeof record === "object" ? record : {};
    const mealTexts = normalizeMealTexts(source);
    return {
      id: source.id || `${source.date || todayISO()}-${Date.now()}`,
      date: source.date || todayISO(),
      weight: toNumber(source.weight),
      sleepHours: toNumber(source.sleepHours),
      sleepQuality: toNumber(source.sleepQuality),
      dailyStatus: source.dailyStatus || "",
      mealTexts,
      dietText: composeDietText(mealTexts, source.dietText),
      mealSources: normalizeMealSources(source),
      workoutText: source.workoutText || "",
      steps: toNumber(source.steps),
      cardioText: source.cardioText || "",
      feedbackText: source.feedbackText || "",
      noteText: source.noteText || "",
      dietTags: Array.isArray(source.dietTags) ? [...source.dietTags] : [],
      bodyTags: Array.isArray(source.bodyTags) ? [...source.bodyTags] : [],
      hunger: toNumber(source.hunger),
      stress: toNumber(source.stress),
      trainingRpe: toNumber(source.trainingRpe),
      createdAt: source.createdAt || new Date().toISOString(),
      updatedAt: source.updatedAt || new Date().toISOString(),
    };
  }

  function cleanText(value) {
    return String(value || "").trim();
  }

  function hasValidStatus(record) {
    const text = cleanText(record.dailyStatus);
    return Boolean(text) && !PLACEHOLDER_TEXTS.has(text);
  }

  function cleanTags(tags) {
    if (!Array.isArray(tags)) return [];
    return tags.map((tag) => cleanText(tag)).filter((tag) => Boolean(tag) && !PLACEHOLDER_TEXTS.has(tag));
  }

  function hasValidDietContent(record) {
    if (record.mealTexts && typeof record.mealTexts === "object") {
      if (Object.values(record.mealTexts).some((text) => Boolean(cleanText(text)))) {
        return true;
      }
    }
    const parsed = parseLegacyMealTexts(record.dietText);
    return Object.values(parsed).some((text) => Boolean(cleanText(text)));
  }

  function hasValidRecordContent(record) {
    return (
      isValidMetricValue("weight", record.weight) ||
      isValidMetricValue("stress", record.stress) ||
      isValidMetricValue("trainingRpe", record.trainingRpe) ||
      isValidMetricValue("steps", record.steps) ||
      hasValidStatus(record) ||
      hasValidDietContent(record) ||
      cleanTags(record.dietTags).length > 0 ||
      Boolean(cleanText(record.workoutText)) ||
      Boolean(cleanText(record.cardioText)) ||
      cleanTags(record.bodyTags).length > 0 ||
      Boolean(cleanText(record.feedbackText)) ||
      Boolean(cleanText(record.noteText))
    );
  }

  function sortRecords(records) {
    return records.map(normalizeRecord).sort((a, b) => a.date.localeCompare(b.date));
  }

  function dedupeRecordsByDate(records) {
    const byDate = new Map();
    (Array.isArray(records) ? records : []).forEach((raw) => {
      if (!raw || typeof raw !== "object") return;
      const normalized = normalizeRecord(raw);
      byDate.set(normalized.date, normalized);
    });
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  function copyRecordToDate(record, targetDate) {
    const copied = normalizeRecord({
      ...record,
      date: targetDate,
      sleepHours: null,
      sleepQuality: null,
      hunger: null,
      createdAt: "",
      updatedAt: "",
    });
    return {
      ...copied,
      dietTags: [...copied.dietTags],
      bodyTags: [...copied.bodyTags],
      mealTexts: { ...copied.mealTexts },
      mealSources: { ...copied.mealSources },
    };
  }

  function recordsInRange(records, startDate, endDate) {
    if (!startDate || !endDate || startDate > endDate) return [];
    return dedupeRecordsByDate(records).filter((record) => record.date >= startDate && record.date <= endDate);
  }

  function rollingWeightAverage(records, endDate, days = 7) {
    const startDate = addDays(endDate, -(days - 1));
    const weights = recordsInRange(records, startDate, endDate)
      .map((record) => record.weight)
      .filter((value) => isValidMetricValue("weight", value));
    return average(weights, 2);
  }

  function currentStreak(records, endDate = todayISO()) {
    const dates = new Set(
      dedupeRecordsByDate(records)
        .filter(hasValidRecordContent)
        .map((record) => record.date)
    );
    let cursor = endDate;
    let count = 0;
    while (dates.has(cursor)) {
      count += 1;
      cursor = addDays(cursor, -1);
    }
    return count;
  }

  function countInclusiveDays(startDate, endDate) {
    if (!startDate || !endDate || startDate > endDate) return 0;
    const start = parseDate(startDate);
    const end = parseDate(endDate);
    if (!start || !end) return 0;
    return Math.round((end - start) / 86400000) + 1;
  }

  function resolveStatisticalPeriod(plannedStartDate, plannedEndDate, currentDate = todayISO()) {
    const plannedDays = countInclusiveDays(plannedStartDate, plannedEndDate);
    if (!plannedStartDate || !plannedEndDate || plannedStartDate > currentDate) {
      return {
        plannedStartDate,
        plannedEndDate,
        plannedDays,
        actualStartDate: null,
        actualEndDate: null,
        actualDays: 0,
        isStarted: false,
        isCompleted: false,
      };
    }
    const isCompleted = plannedEndDate <= currentDate;
    const actualStartDate = plannedStartDate;
    const actualEndDate = isCompleted ? plannedEndDate : currentDate;
    const actualDays = countInclusiveDays(actualStartDate, actualEndDate);
    return {
      plannedStartDate,
      plannedEndDate,
      plannedDays,
      actualStartDate,
      actualEndDate,
      actualDays,
      isStarted: true,
      isCompleted,
    };
  }

  function rawAverage(values) {
    if (!values.length) return null;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  function computeMetricStats(dailyRecords, field) {
    const values = dailyRecords
      .map((record) => record[field])
      .filter((value) => isValidMetricValue(field, value));
    return {
      recordedDays: values.length,
      rawAverage: rawAverage(values),
    };
  }

  function summarizeRange(records, startDate, endDate, options = {}) {
    const currentDate = options.today || todayISO();
    const period = resolveStatisticalPeriod(startDate, endDate, currentDate);
    const rangeRecords = period.isStarted
      ? recordsInRange(records, period.actualStartDate, period.actualEndDate)
      : [];
    const recordedDays = rangeRecords.filter(hasValidRecordContent).length;

    const weightStats = computeMetricStats(rangeRecords, "weight");
    const sleepStats = computeMetricStats(rangeRecords, "sleepHours");
    const sleepQualityStats = computeMetricStats(rangeRecords, "sleepQuality");
    const stressStats = computeMetricStats(rangeRecords, "stress");
    const trainingRpeStats = computeMetricStats(rangeRecords, "trainingRpe");
    const stepsStats = computeMetricStats(rangeRecords, "steps");

    return {
      records: rangeRecords,
      plannedStartDate: period.plannedStartDate,
      plannedEndDate: period.plannedEndDate,
      plannedDays: period.plannedDays,
      actualStartDate: period.actualStartDate,
      actualEndDate: period.actualEndDate,
      actualDays: period.actualDays,
      isStarted: period.isStarted,
      isCompleted: period.isCompleted,
      expectedDays: period.actualDays,
      recordedDays,
      weightRawAverage: weightStats.rawAverage,
      weightAverage: round(weightStats.rawAverage, 2),
      weightRecordedDays: weightStats.recordedDays,
      sleepRawAverage: sleepStats.rawAverage,
      sleepAverage: round(sleepStats.rawAverage, 1),
      sleepRecordedDays: sleepStats.recordedDays,
      sleepQualityRawAverage: sleepQualityStats.rawAverage,
      sleepQualityAverage: round(sleepQualityStats.rawAverage, 1),
      sleepQualityRecordedDays: sleepQualityStats.recordedDays,
      stressRawAverage: stressStats.rawAverage,
      stressAverage: round(stressStats.rawAverage, 1),
      stressRecordedDays: stressStats.recordedDays,
      trainingRpeRawAverage: trainingRpeStats.rawAverage,
      trainingRpeAverage: round(trainingRpeStats.rawAverage, 1),
      trainingRpeRecordedDays: trainingRpeStats.recordedDays,
      stepsRawAverage: stepsStats.rawAverage,
      stepsAverage: round(stepsStats.rawAverage, 0),
      stepsRecordedDays: stepsStats.recordedDays,
      workouts: rangeRecords.filter((record) => Boolean(cleanText(record.workoutText))).length,
      feedback: rangeRecords
        .filter((record) => Boolean(cleanText(record.feedbackText)) || Boolean(cleanText(record.noteText)))
        .map((record) => `${formatDateCn(record.date)}：${[cleanText(record.feedbackText), cleanText(record.noteText)].filter(Boolean).join("；")}`),
    };
  }

  function valueOrDash(value, suffix = "") {
    if (value === null || value === undefined || value === "") return "--";
    return `${value}${suffix}`;
  }

  function indentRawText(text) {
    return String(text || "")
      .trim()
      .split(/\r?\n/)
      .map((line) => `  ${line}`)
      .join("\n");
  }

  function formatRawEntries(records, field) {
    const entries = records
      .filter((record) => Boolean(cleanText(record[field])))
      .map((record) => `- ${formatDateCn(record.date)}：\n${indentRawText(record[field])}`);
    return entries.join("\n");
  }

  function formatMealTextLine(label, text) {
    const lines = String(text || "").trim().split(/\r?\n/);
    if (!lines.length || !lines[0]) return "";
    return [`  ${label}：${lines[0]}`, ...lines.slice(1).map((line) => `    ${line}`)].join("\n");
  }

  function formatMealTextEntries(records) {
    const entries = records
      .filter(hasValidDietContent)
      .map((record) => {
        const mealLines = Object.entries(MEAL_SOURCE_LABELS)
          .map(([key, label]) => formatMealTextLine(label, record.mealTexts?.[key]))
          .filter(Boolean);
        if (mealLines.length) return `- ${formatDateCn(record.date)}：\n${mealLines.join("\n")}`;
        return `- ${formatDateCn(record.date)}：\n${indentRawText(record.dietText)}`;
      });
    return entries.join("\n");
  }

  function formatScoreEntries(records, field, suffix = "/10") {
    const entries = records
      .filter((record) => isValidMetricValue(field, record[field]))
      .map((record) => `- ${formatDateCn(record.date)}：${record[field]}${suffix}`);
    return entries.join("\n");
  }

  function formatStatusEntries(records) {
    const entries = records
      .filter(hasValidStatus)
      .map((record) => `- ${formatDateCn(record.date)}：${cleanText(record.dailyStatus)}`);
    return entries.join("\n");
  }

  function formatTagEntries(records, field) {
    const entries = records
      .map((record) => ({ date: record.date, tags: cleanTags(record[field]) }))
      .filter((entry) => entry.tags.length > 0)
      .map((entry) => `- ${formatDateCn(entry.date)}：${entry.tags.join("，")}`);
    return entries.join("\n");
  }

  function formatEffectiveAverageLine(label, rawValue, digits, unit, recordedDays, actualDays) {
    if (!recordedDays || !Number.isFinite(rawValue)) return "";
    return `- ${label}：${round(rawValue, digits)}${unit}（${recordedDays}/${actualDays}天）`;
  }

  function getReportRange(type, selectedDate) {
    if (type === "monthly") {
      const selected = parseDate(selectedDate) || new Date();
      const year = selected.getFullYear();
      const month = selected.getMonth() + 1;
      const days = new Date(year, month, 0).getDate();
      const monthText = String(month).padStart(2, "0");
      return {
        startDate: `${year}-${monthText}-01`,
        endDate: `${year}-${monthText}-${String(days).padStart(2, "0")}`,
      };
    }
    const days = REPORT_TYPES[type].days;
    return {
      startDate: addDays(selectedDate, -(days - 1)),
      endDate: selectedDate,
    };
  }

  function formatReportTitle(type, selectedDate, period, currentDate) {
    if (type === "monthly") {
      const selected = parseDate(selectedDate) || parseDate(currentDate) || new Date();
      return `${selected.getFullYear()}.${selected.getMonth() + 1} ${REPORT_TYPES[type].label}`;
    }
    const titleDate = period.plannedEndDate <= currentDate ? period.plannedEndDate : currentDate;
    return `${formatDateCn(titleDate)} ${REPORT_TYPES[type].label}`;
  }

  function generateReport(records, options = {}) {
    const type = REPORT_TYPES[options.type] ? options.type : "weekly";
    const currentDate = options.today || todayISO();
    const selectedDate = options.endDate || currentDate;
    const { startDate, endDate } = getReportRange(type, selectedDate);
    const summary = summarizeRange(records, startDate, endDate, { today: currentDate });

    const title = formatReportTitle(type, selectedDate, summary, currentDate);
    const headerBlock = [
      `计划周期：${formatDateCn(summary.plannedStartDate)} - ${formatDateCn(summary.plannedEndDate)}`,
      summary.isStarted
        ? `统计周期：${formatDateCn(summary.actualStartDate)} - ${formatDateCn(summary.actualEndDate)}`
        : "统计周期：未开始",
      `统计天数：${summary.actualDays}天`,
      `已记录天数：${summary.recordedDays}天`,
    ].join("\n");

    const blocks = [title, headerBlock];

    const bodyLines = [
      formatEffectiveAverageLine(
        "有效日平均体重",
        summary.weightRawAverage,
        2,
        "kg",
        summary.weightRecordedDays,
        summary.actualDays
      ),
      formatEffectiveAverageLine(
        "有效日平均压力",
        summary.stressRawAverage,
        1,
        "/10",
        summary.stressRecordedDays,
        summary.actualDays
      ),
    ].filter(Boolean);
    const statusEntries = formatStatusEntries(summary.records);
    if (statusEntries) {
      bodyLines.push("每日状态记录", statusEntries);
    }
    if (bodyLines.length) {
      blocks.push(["身体与恢复", ...bodyLines].join("\n"));
    }

    const dietLines = [];
    const mealEntries = formatMealTextEntries(summary.records);
    if (mealEntries) {
      dietLines.push("饮食原文", mealEntries);
    }
    const dietTagEntries = formatTagEntries(summary.records, "dietTags");
    if (dietTagEntries) {
      dietLines.push("饮食标签记录", dietTagEntries);
    }
    if (dietLines.length) {
      blocks.push(dietLines.join("\n"));
    }

    const workoutLines = [];
    const workoutEntries = formatRawEntries(summary.records, "workoutText");
    if (workoutEntries) {
      workoutLines.push("训练原文", workoutEntries);
    }
    const rpeEntries = formatScoreEntries(summary.records, "trainingRpe");
    if (rpeEntries) {
      workoutLines.push("训练强度 RPE 记录", rpeEntries);
    }
    if (workoutLines.length) {
      blocks.push(workoutLines.join("\n"));
    }

    const activityLines = [];
    const stepsLine = formatEffectiveAverageLine(
      "有效日平均步数",
      summary.stepsRawAverage,
      0,
      "步",
      summary.stepsRecordedDays,
      summary.actualDays
    );
    if (stepsLine) {
      activityLines.push(stepsLine);
    }
    const cardioEntries = formatRawEntries(summary.records, "cardioText");
    if (cardioEntries) {
      activityLines.push("有氧记录", cardioEntries);
    }
    if (activityLines.length) {
      blocks.push(["活动", ...activityLines].join("\n"));
    }

    const feedbackLines = [];
    const bodyTagEntries = formatTagEntries(summary.records, "bodyTags");
    if (bodyTagEntries) {
      feedbackLines.push("身体标签记录", bodyTagEntries);
    }
    if (summary.feedback.length) {
      feedbackLines.push(summary.feedback.map((item) => `- ${item}`).join("\n"));
    }
    if (feedbackLines.length) {
      blocks.push(["身体反馈与备注", ...feedbackLines].join("\n"));
    }

    return blocks.join("\n\n");
  }

  function generateDailySummary(record) {
    const normalized = normalizeRecord(record);
    return [
      `${formatDateCn(normalized.date)} 每日记录`,
      `体重：${valueOrDash(normalized.weight, "kg")}`,
      `状态：${normalized.dailyStatus || "未记录"}`,
      `饮食场景：${formatMealSources(normalized.mealSources, true)}`,
      `饮食内容：\n${indentRawText(normalized.dietText || "无")}`,
      `训练内容：\n${indentRawText(normalized.workoutText || "无")}`,
      `活动：${valueOrDash(normalized.steps, "步")}，${normalized.cardioText || "无有氧记录"}`,
      `快速标签：${[...normalized.dietTags, ...normalized.bodyTags].join("，") || "无"}`,
      `反馈：${normalized.feedbackText || "无"}`,
      `备注：${normalized.noteText || "无"}`,
    ].join("\n");
  }

  const api = {
    REPORT_TYPES,
    FOOD_DB,
    MEAL_SOURCE_LABELS,
    todayISO,
    addDays,
    formatDateCn,
    toNumber,
    isValidMetricValue,
    hasValidRecordContent,
    round,
    average,
    estimateNutrition,
    parseWorkout,
    setsToText,
    composeDietText,
    formatMealSources,
    normalizeRecord,
    copyRecordToDate,
    sortRecords,
    dedupeRecordsByDate,
    recordsInRange,
    rollingWeightAverage,
    currentStreak,
    resolveStatisticalPeriod,
    summarizeRange,
    generateReport,
    generateDailySummary,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.BodyLogCore = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
