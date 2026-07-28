import { readFile, writeFile } from "node:fs/promises";
import { estimateBundleCost, estimateCost, estimateRecipeCost } from "../js/domain/cost-engine.js";
import { estimateBundleNutrition, estimateRecipeNutrition, scoreBundle } from "../js/domain/nutrition-engine.js";

const DATA = new URL("../data/", import.meta.url);

const ingredientUnitConversions = {
  "dau-hu": { piece: { grams: 120, aliases: ["miếng", "mieng"] } },
  "dau-hu-non": { box: { grams: 250, aliases: ["hộp", "hop"] } },
  "trung-ga": { egg: { grams: 55, aliases: ["quả", "qua"] } },
  "trung-vit": { egg: { grams: 65, aliases: ["quả", "qua"] } },
  "ca-chua": { fruit: { grams: 90, aliases: ["quả", "trái", "qua", "trai"] } },
  chanh: { fruit: { grams: 60, aliases: ["quả", "trái", "qua", "trai"] } },
  "rau-muong": { bunch: { grams: 500, aliases: ["bó", "bo"] } },
  "cai-thia": { bunch: { grams: 500, aliases: ["bó", "bo"] } },
  "cai-bo-xoi": { bunch: { grams: 500, aliases: ["bó", "bo"] } },
  sa: { bunch: { grams: 100, aliases: ["bó", "bo"] } },
  toi: { clove: { grams: 5, aliases: ["tép", "tep"] } },
  "dau-canola": { bottle: { ml: 1000, aliases: ["chai"] }, tablespoon: { ml: 15, grams: 15, aliases: ["muỗng canh"] }, teaspoon: { ml: 5, grams: 5, aliases: ["muỗng cà phê"] } },
  "nuoc-mam": { bottle: { ml: 500, aliases: ["chai"] }, tablespoon: { ml: 15, grams: 15, aliases: ["muỗng canh"] }, teaspoon: { ml: 5, grams: 5, aliases: ["muỗng cà phê"] } },
  "nuoc-tuong-it-natri": { bottle: { ml: 300, aliases: ["chai"] }, tablespoon: { ml: 15, grams: 15, aliases: ["muỗng canh"] }, teaspoon: { ml: 5, grams: 5, aliases: ["muỗng cà phê"] } },
};

function defaultUnitConversions(ingredient) {
  const conversions = ingredient.group === "pantry-sauce"
    ? { ml: { ml: 1, grams: 1 }, l: { ml: 1000, grams: 1000 } }
    : { g: { grams: 1 }, kg: { grams: 1000 } };
  const priceUnit = ingredient.priceRef?.unit;
  if (priceUnit === "mieng") conversions.piece = { grams: 120, aliases: ["miếng", "mieng"] };
  if (priceUnit === "hop") conversions.box = { grams: 250, aliases: ["hộp", "hop"] };
  if (priceUnit === "qua") conversions[ingredient.id?.startsWith("trung-") ? "egg" : "fruit"] = { grams: ingredient.id?.startsWith("trung-") ? 55 : 60, aliases: ["quả", "qua"] };
  if (priceUnit === "bo") conversions.bunch = { grams: 500, aliases: ["bó", "bo"] };
  const bottle = /^chai-(\d+)(ml|l)$/.exec(priceUnit || "");
  if (bottle) conversions.bottle = { ml: Number(bottle[1]) * (bottle[2] === "l" ? 1000 : 1), aliases: ["chai"] };
  return conversions;
}

async function json(name) {
  return JSON.parse(await readFile(new URL(name, DATA), "utf8"));
}

function slugify(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function recipe(def, ingredients) {
  const all = [...def.ingredients, ...(def.seasonings || [])];
  return {
    id: def.id,
    slug: def.slug || def.id,
    name: def.name,
    description: def.description,
    category: def.category,
    cookingMethods: def.cookingMethods,
    baseServings: def.baseServings || 4,
    prepMinutes: def.prepMinutes,
    cookMinutes: def.cookMinutes,
    difficulty: def.difficulty || "easy",
    estimatedCost: estimateCost(all, ingredients),
    nutritionEstimate: estimateRecipeNutrition(def, ingredients),
    ingredients: def.ingredients.map((item) => ({ scalable: true, ...item })),
    seasonings: (def.seasonings || []).map((item) => ({ scalable: true, ...item })),
    steps: def.steps,
    storage: def.storage || { method: "Hộp kín, ngăn mát tủ lạnh; để nguội dưới 2 giờ trước khi đóng hộp", durationDays: 2 },
    reheating: def.reheating || { method: "Hâm đến nóng đều bằng chảo hoặc lò vi sóng mức vừa", temperatureGuidance: "Đạt nóng bốc hơi; dùng ngay sau khi hâm", maxReheats: 1, containerRecommendation: "Hộp thủy tinh hoặc hộp chịu nhiệt, mở hé nắp khi hâm" },
    freezing: def.freezing || { freezable: false, instructions: "Không ưu tiên cấp đông cho món này", thawing: "" },
    substitutions: [],
    healthTags: def.healthTags || ["giau-protein"],
    mealPrepTags: def.mealPrepTags || ["hop-com"],
    mealPrepScore: def.mealPrepScore || 75,
    image: def.image || "assets/illustrations/chicken-cartoon.webp",
    status: "published",
  };
}

function completeSimple(component, role, ingredients) {
  if (!component || component.kind === "recipe") return component;
  const items = component.items || component.ingredients || [];
  const label = component.label;
  const method = role === "soup" ? "canh" : component.type === "rice" ? "rice" : /salad|trộn/i.test(label) ? "salad" : /hấp/i.test(label) ? "hap" : /luộc/i.test(label) ? "luoc" : "simple";
  const seasonings = component.seasonings || (role === "soup"
    ? [{ ingredientId: "hanh-la", name: "Hành lá", quantity: 20, unit: "g" }, { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 15, unit: "ml" }]
    : component.kind === "carb" ? [] : [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 10, unit: "ml" }]);
  const waterAmount = role === "soup" ? component.waterAmount || { quantity: 700, unit: "ml" } : null;
  const steps = component.steps || (role === "soup"
    ? ["Rửa sạch và cắt nguyên liệu vừa ăn.", "Đun sôi nước dùng hoặc nước lọc.", "Cho nguyên liệu vào nấu đến khi vừa mềm.", "Nêm nhẹ, thêm hành lá rồi tắt bếp."]
    : component.kind === "carb"
      ? ["Vo gạo nhẹ tay.", "Nấu với lượng nước phù hợp.", "Xới tơi và để riêng khỏi món nước.", "Chia phần theo khẩu phần."]
      : method === "salad"
        ? ["Rửa sạch rau củ và để thật ráo.", "Cắt miếng vừa ăn.", "Để sốt riêng cho đến sát giờ ăn.", "Trộn nhanh ngay trước khi dùng."]
        : ["Rửa sạch nguyên liệu.", method === "hap" ? "Hấp đến khi vừa chín." : "Luộc trong nước sôi đến khi vừa chín.", "Vớt ra để ráo.", "Để riêng khỏi món mặn và cơm."]);
  const nutritionEstimate = { isEstimate: true, ...estimateRecipeNutrition({ ingredients: items, seasonings, baseServings: 4 }, ingredients) };
  const costEstimate = estimateCost([...items, ...seasonings], ingredients);
  return {
    ...component,
    name: component.name || label,
    description: component.description || `${label} hoàn chỉnh cho mâm cơm 4 người.`,
    ingredients: items,
    seasonings,
    waterAmount,
    steps,
    prepMinutes: component.prepMinutes ?? (role === "carb" ? 5 : 8),
    cookMinutes: component.cookMinutes ?? (role === "soup" ? 15 : role === "carb" ? 25 : method === "salad" ? 0 : 8),
    storage: component.storage || {
      durationHours: role === "soup" ? 20 : method === "salad" ? 8 : role === "carb" ? 24 : 20,
      instructions: role === "soup" ? "Để nguội dưới 2 giờ, đựng trong hộp kín chống rò." : method === "salad" ? "Rau và sốt để riêng, giữ lạnh, không hâm." : role === "carb" ? "Cơm để riêng trong hộp kín, làm nguội nhanh trước khi cho vào tủ lạnh." : "Để nguội, đựng riêng để tránh bị hấp hơi.",
    },
    reheating: component.reheating || {
      method: method === "salad" ? "Không hâm; dùng lạnh." : role === "soup" ? "Hâm trên bếp hoặc lò vi sóng đến sôi nhẹ." : role === "carb" ? "Hâm cơm với vài giọt nước đến nóng đều." : "Hâm rất nhẹ hoặc dùng nguội để rau không mềm quá.",
      temperatureGuidance: method === "salad" ? "Giữ lạnh đến khi dùng." : "Nóng đều, bốc hơi nhẹ; ăn ngay sau khi hâm.",
      maxReheats: method === "salad" ? 0 : 1,
      containerRecommendation: role === "soup" ? "Hộp kín chống rò, chịu nhiệt." : "Hộp thủy tinh hoặc hộp chịu nhiệt.",
    },
    nutritionEstimate,
    costEstimate,
    healthTags: component.healthTags || ["giau-chat-xo"],
    mealPrepScore: component.mealPrepScore ?? (method === "salad" ? 55 : role === "soup" ? 78 : 72),
  };
}

function ensureFirstItem(component, item) {
  const items = component.items || component.ingredients || [];
  const rest = items.filter((existing) => existing.ingredientId !== item.ingredientId);
  component.items = [item, ...rest];
}

const extraIngredients = [
  { id: "xa-lach", name: "Xà lách", group: "vegetable", season: "quanh-nam", priceRef: { amount: 25000, unit: "kg", currency: "VND", isEstimate: true }, availability: "pho-bien", storage: "Ngăn mát, dùng trong 3 ngày", shelfLifeDays: 3, freezable: false, substitutes: ["dua-leo"], healthTags: ["giau-chat-xo", "it-calo"], aliases: [], storageTips: ["Rửa sát giờ ăn để giữ giòn"], substitutions: ["dua-leo"], allergens: [] },
  { id: "rong-bien-kho", name: "Rong biển khô", group: "vegetable", season: "quanh-nam", priceRef: { amount: 85000, unit: "kg", currency: "VND", isEstimate: true }, availability: "sieu-thi", storage: "Hũ kín, nơi khô ráo", shelfLifeDays: 180, freezable: false, substitutes: ["cai-bo-xoi"], healthTags: ["giau-chat-xo"], aliases: [], storageTips: ["Giữ khô, tránh ẩm"], substitutions: ["cai-bo-xoi"], allergens: [] },
  { id: "rau-ngot", name: "Rau ngót", group: "vegetable", season: "quanh-nam", priceRef: { amount: 25000, unit: "kg", currency: "VND", isEstimate: true }, availability: "pho-bien", storage: "Ngăn mát, dùng trong 2 ngày", shelfLifeDays: 2, freezable: false, substitutes: ["cai-bo-xoi"], healthTags: ["giau-chat-xo"], aliases: [], storageTips: ["Nhặt lá, để ráo trước khi cất"], substitutions: ["cai-bo-xoi"], allergens: [] },
  { id: "rau-den", name: "Rau dền", group: "vegetable", season: "quanh-nam", priceRef: { amount: 22000, unit: "kg", currency: "VND", isEstimate: true }, availability: "pho-bien", storage: "Ngăn mát, dùng trong 2 ngày", shelfLifeDays: 2, freezable: false, substitutes: ["cai-bo-xoi"], healthTags: ["giau-chat-xo"], aliases: [], storageTips: ["Không rửa trước khi cất nếu chưa dùng ngay"], substitutions: ["cai-bo-xoi"], allergens: [] },
];

const recipeDefs = [
  recipe({ id: "ga-ap-chao-sa", name: "Gà áp chảo sả", description: "Ức gà ướp sả tỏi rồi áp chảo nhanh, thơm rõ mùi sả và ít dầu.", category: "poultry", cookingMethods: ["ap-chao"], prepMinutes: 12, cookMinutes: 16, ingredients: [{ ingredientId: "uc-ga", name: "Ức gà cắt miếng dày 2cm", quantity: 700, unit: "g" }, { ingredientId: "sa", name: "Sả băm", quantity: 60, unit: "g" }, { ingredientId: "toi", name: "Tỏi băm", quantity: 20, unit: "g" }], seasonings: [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 25, unit: "ml" }, { ingredientId: "dau-canola", name: "Dầu canola", quantity: 20, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 3, unit: "g" }], steps: ["Ướp gà với sả, tỏi, nước mắm và tiêu 15 phút.", "Làm nóng chảo với dầu canola.", "Áp chảo gà lửa vừa đến vàng hai mặt.", "Đậy nắp 2-3 phút để gà chín đều rồi nghỉ thịt trước khi cắt."], healthTags: ["giau-protein", "it-beo-bao-hoa"], mealPrepScore: 78 }, []),
  recipe({ id: "ga-hap-gung-hanh", name: "Gà hấp gừng hành", description: "Gà hấp mềm với gừng và hành lá, ít dầu, hợp ăn nóng trong bữa tối gia đình.", category: "poultry", cookingMethods: ["hap"], prepMinutes: 12, cookMinutes: 28, ingredients: [{ ingredientId: "ga-ta", name: "Gà ta chặt miếng", quantity: 700, unit: "g" }, { ingredientId: "gung", name: "Gừng thái lát", quantity: 35, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá cắt khúc", quantity: 50, unit: "g" }], seasonings: [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 25, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 2, unit: "g" }], steps: ["Xếp gừng dưới đĩa hấp, đặt gà lên trên.", "Hấp lửa vừa đến khi gà chín mềm.", "Rưới nước tương ít natri và rắc hành lá.", "Ủ thêm 2 phút rồi dùng nóng."], healthTags: ["giau-protein", "low-oil"], mealPrepScore: 70 }, []),
  recipe({ id: "heo-kho-tieu-kieu-nac", name: "Heo kho tiêu kiểu nạc", description: "Thịt heo nạc vai kho tiêu nhỏ lửa, đậm vừa phải để dùng cho hộp cơm.", category: "pork", cookingMethods: ["kho"], prepMinutes: 12, cookMinutes: 35, ingredients: [{ ingredientId: "thit-heo-nac-vai", name: "Thịt heo nạc vai cắt miếng", quantity: 600, unit: "g" }, { ingredientId: "hanh-tim", name: "Hành tím băm", quantity: 40, unit: "g" }, { ingredientId: "toi", name: "Tỏi băm", quantity: 20, unit: "g" }], seasonings: [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 35, unit: "ml" }, { ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 20, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 5, unit: "g" }], steps: ["Ướp thịt với hành tím, tỏi, nước mắm, nước tương và tiêu.", "Áp chảo cho thịt săn mặt.", "Thêm nước xâm xấp, kho nhỏ lửa đến mềm.", "Mở nắp cho nước kho sánh nhẹ."], healthTags: ["giau-protein"], mealPrepScore: 88 }, []),
  recipe({ id: "dau-hu-sot-gung-hanh", name: "Đậu hũ sốt gừng hành", description: "Đậu hũ áp chảo nhẹ rồi áo sốt gừng hành thơm, món plant-forward ăn cùng cơm.", category: "tofu", cookingMethods: ["ap-chao"], prepMinutes: 10, cookMinutes: 14, ingredients: [{ ingredientId: "dau-hu", name: "Đậu hũ cắt miếng", quantity: 4, unit: "miếng" }, { ingredientId: "gung", name: "Gừng băm", quantity: 30, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 60, unit: "g" }], seasonings: [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 30, unit: "ml" }, { ingredientId: "dau-canola", name: "Dầu canola", quantity: 20, unit: "ml" }], steps: ["Thấm khô đậu hũ và áp chảo vàng nhẹ.", "Phi gừng với dầu canola.", "Thêm nước tương và hành lá vào tạo sốt.", "Cho đậu hũ vào áo sốt nhẹ tay rồi tắt bếp."], image: "assets/illustrations/tofu-egg-cartoon.webp", healthTags: ["ho-tro-gan", "giau-protein"], mealPrepScore: 72 }, []),
  recipe({ id: "canh-ca-chua-trung-nhe", name: "Canh cà chua trứng nhẹ", description: "Canh cà chua thả trứng nấu nhanh, nước dùng thanh, dùng như món canh chứ không phải trứng áp chảo.", category: "egg", cookingMethods: ["canh"], prepMinutes: 8, cookMinutes: 12, ingredients: [{ ingredientId: "trung-ga", name: "Trứng gà đánh tan", quantity: 3, unit: "quả" }, { ingredientId: "ca-chua", name: "Cà chua bổ múi", quantity: 3, unit: "quả" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 30, unit: "g" }], seasonings: [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 15, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 1, unit: "g" }], steps: ["Xào sơ cà chua cho ra nước.", "Thêm nước dùng hoặc nước lọc và đun sôi.", "Hạ lửa, rót trứng thành dòng mỏng.", "Nêm nhẹ, thêm hành lá và tiêu."], image: "assets/illustrations/tofu-egg-cartoon.webp", healthTags: ["giau-protein"], mealPrepScore: 60 }, []),
  recipe({ id: "ga-ap-chao-paprika", name: "Gà áp chảo paprika", description: "Ức gà áp chảo với paprika nhẹ, thơm nhưng không cay gắt, hợp bữa tối có salad.", category: "poultry", cookingMethods: ["ap-chao"], prepMinutes: 10, cookMinutes: 16, ingredients: [{ ingredientId: "uc-ga", name: "Ức gà", quantity: 700, unit: "g" }, { ingredientId: "toi", name: "Tỏi băm", quantity: 20, unit: "g" }], seasonings: [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 20, unit: "ml" }, { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 20, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 3, unit: "g" }], steps: ["Ướp gà với tỏi, tiêu và nước mắm.", "Áp chảo lửa vừa đến khi vàng.", "Đậy nắp ngắn để gà chín tới.", "Nghỉ thịt 3 phút trước khi cắt."], healthTags: ["giau-protein", "it-beo-bao-hoa"], mealPrepScore: 74 }, []),
  recipe({ id: "heo-sot-gung", name: "Heo sốt gừng", description: "Thịt heo nạc xào nhanh với sốt gừng hành, dùng cho hộp cơm khi để riêng rau.", category: "pork", cookingMethods: ["xao"], prepMinutes: 12, cookMinutes: 18, ingredients: [{ ingredientId: "thit-heo-nac-vai", name: "Thịt heo nạc vai thái lát", quantity: 600, unit: "g" }, { ingredientId: "gung", name: "Gừng thái sợi", quantity: 35, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 40, unit: "g" }], seasonings: [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 30, unit: "ml" }, { ingredientId: "dau-canola", name: "Dầu canola", quantity: 20, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 2, unit: "g" }], steps: ["Ướp thịt với nước tương, tiêu và một nửa gừng.", "Xào thịt lửa vừa cao đến săn.", "Thêm gừng còn lại và ít nước để tạo sốt.", "Tắt bếp, trộn hành lá."], healthTags: ["giau-protein"], mealPrepScore: 82 }, []),
  recipe({ id: "dau-hu-kho-nam", name: "Đậu hũ kho nấm", description: "Đậu hũ kho cùng nấm hương trong nền sốt kho ít ngọt, hợp hộp cơm chay.", category: "tofu", cookingMethods: ["kho"], prepMinutes: 12, cookMinutes: 24, ingredients: [{ ingredientId: "dau-hu", name: "Đậu hũ cắt miếng", quantity: 4, unit: "miếng" }, { ingredientId: "nam-huong-tuoi", name: "Nấm hương tươi", quantity: 180, unit: "g" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], seasonings: [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 35, unit: "ml" }, { ingredientId: "dau-canola", name: "Dầu canola", quantity: 15, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 2, unit: "g" }], steps: ["Áp chảo đậu hũ cho săn.", "Phi hành tím, cho nấm vào xào thơm.", "Thêm nước tương và ít nước, cho đậu hũ vào kho nhỏ lửa.", "Kho đến khi sốt áo đều đậu và nấm."], image: "assets/illustrations/tofu-egg-cartoon.webp", healthTags: ["ho-tro-gan", "giau-protein"], mealPrepScore: 90 }, []),
  recipe({ id: "ca-ap-chao-chanh-tieu", name: "Cá áp chảo chanh tiêu", description: "Cá áp chảo nhanh với chanh và tiêu, vị nhẹ để ăn cùng rau trộn và canh.", category: "fish", cookingMethods: ["ap-chao"], prepMinutes: 10, cookMinutes: 16, ingredients: [{ ingredientId: "ca-thu", name: "Cá thu cắt khúc", quantity: 600, unit: "g" }, { ingredientId: "chanh", name: "Chanh", quantity: 2, unit: "quả" }, { ingredientId: "toi", name: "Tỏi băm", quantity: 15, unit: "g" }], seasonings: [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 20, unit: "ml" }, { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 20, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 4, unit: "g" }], steps: ["Ướp cá với nước mắm, tiêu và tỏi 10 phút.", "Áp chảo cá đến vàng hai mặt.", "Vắt chanh vào chảo ở cuối để tạo mùi thơm.", "Dùng ngay, tránh hâm nhiều lần để cá không khô."], image: "assets/illustrations/fish-cartoon.webp", healthTags: ["giau-protein", "omega-3"], mealPrepScore: 68 }, []),
  recipe({ id: "heo-ham-cu-qua", name: "Heo hầm củ quả", description: "Thịt heo nạc hầm cùng bí đỏ và cà rốt, mềm và phù hợp chuẩn bị hộp trưa.", category: "pork", cookingMethods: ["ham"], prepMinutes: 15, cookMinutes: 45, ingredients: [{ ingredientId: "thit-heo-nac-vai", name: "Thịt heo nạc vai", quantity: 550, unit: "g" }, { ingredientId: "bi-do", name: "Bí đỏ", quantity: 350, unit: "g" }, { ingredientId: "ca-rot", name: "Cà rốt", quantity: 250, unit: "g" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], seasonings: [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 25, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu xay", quantity: 2, unit: "g" }], steps: ["Áp chảo thịt heo cho săn.", "Thêm nước dùng, hầm nhỏ lửa đến khi thịt bắt đầu mềm.", "Cho bí đỏ và cà rốt vào hầm tiếp.", "Nêm nhẹ, tắt bếp khi củ quả mềm nhưng chưa nát."], image: "assets/illustrations/pork-cartoon.webp", healthTags: ["giau-protein", "giau-chat-xo"], mealPrepScore: 88 }, []),
];

async function main() {
  const ingredients = await json("ingredients.json");
  const ingredientById = new Map(ingredients.map((item) => [item.id, item]));
  for (const item of extraIngredients) {
    if (!ingredientById.has(item.id)) ingredients.push(item);
  }
  for (const item of ingredients) {
    item.unitConversions = { ...defaultUnitConversions(item), ...(item.unitConversions || {}), ...(ingredientUnitConversions[item.id] || {}) };
  }

  const recipes = await json("recipes.json");
  const recipeMap = new Map(recipes.map((item) => [item.id, item]));
  for (const def of recipeDefs.map((item) => recipe({ ...item }, ingredients))) {
    recipeMap.set(def.id, def);
  }
  const updatedRecipes = Array.from(recipeMap.values()).map((item) => {
    const all = [...(item.ingredients || []), ...(item.seasonings || [])];
    return {
      ...item,
      nutritionEstimate: estimateRecipeNutrition(item, ingredients),
      estimatedCost: estimateRecipeCost(item, ingredients),
      reheating: {
        method: item.reheating?.method || "Hâm đến nóng đều bằng chảo hoặc lò vi sóng mức vừa.",
        temperatureGuidance: item.reheating?.temperatureGuidance || "Nóng đều, bốc hơi nhẹ; dùng ngay sau khi hâm.",
        maxReheats: item.reheating?.maxReheats ?? 1,
        containerRecommendation: item.reheating?.containerRecommendation || "Hộp thủy tinh hoặc hộp chịu nhiệt.",
      },
    };
  });
  const recipesById = Object.fromEntries(updatedRecipes.map((item) => [item.id, item]));

  const mealBundlesData = await json("meal-bundles.json");
  const bundleMap = new Map(mealBundlesData.bundles.map((item) => [item.id, item]));
  const updates = {
    "day-1-dinner": ["Gà áp chảo sả, cải ngọt luộc, canh bí đao thịt bằm và cơm", "ga-ap-chao-sa", "Gà áp chảo sả"],
    "day-2-dinner": ["Gà hấp gừng hành, bông cải hấp, canh cải ngọt và cơm", "ga-hap-gung-hanh", "Gà hấp gừng hành"],
    "day-2-lunch": ["Heo kho tiêu kiểu nạc, cải thìa luộc, canh bí đao và cơm", "heo-kho-tieu-kieu-nac", "Heo kho tiêu kiểu nạc"],
    "day-3-dinner": ["Đậu hũ sốt gừng hành, rau muống xào tỏi, canh cà chua trứng nhẹ và cơm", "dau-hu-sot-gung-hanh", "Đậu hũ sốt gừng hành"],
    "day-4-dinner": ["Gà áp chảo paprika, salad xà lách dưa leo cà chua, canh bí đỏ và cơm", "ga-ap-chao-paprika", "Gà áp chảo paprika"],
    "day-4-lunch": ["Heo sốt gừng, cải ngọt luộc, canh rau ngót và cơm", "heo-sot-gung", "Heo sốt gừng"],
    "day-5-lunch": ["Đậu hũ kho nấm, bông cải hấp, canh bí đao và cơm", "dau-hu-kho-nam", "Đậu hũ kho nấm"],
    "day-7-dinner": ["Cá áp chảo chanh tiêu, rau trộn, canh bí đỏ và cơm", "ca-ap-chao-chanh-tieu", "Cá áp chảo chanh tiêu"],
    "day-7-lunch": ["Heo hầm củ quả, rau luộc theo mùa, canh cải và cơm", "heo-ham-cu-qua", "Heo hầm củ quả"],
  };
  for (const [id, [name, recipeId, label]] of Object.entries(updates)) {
    const bundle = bundleMap.get(id);
    bundle.name = name;
    bundle.components.main.recipeId = recipeId;
    bundle.components.main.label = label;
  }
  bundleMap.get("day-3-dinner").components.soup = { kind: "recipe", recipeId: "canh-ca-chua-trung-nhe", label: "Canh cà chua trứng nhẹ" };
  bundleMap.get("day-3-lunch").name = "Cá thu sốt cà chua, bông cải luộc, canh cải xanh và cơm";
  bundleMap.get("day-3-lunch").components.main.label = "Cá thu sốt cà chua";
  ensureFirstItem(bundleMap.get("day-4-dinner").components.vegetable, { ingredientId: "xa-lach", name: "Xà lách", quantity: 200, unit: "g" });
  bundleMap.get("day-4-lunch").components.soup.items = [{ ingredientId: "rau-ngot", name: "Rau ngót", quantity: 450, unit: "g" }];
  bundleMap.get("day-6-dinner").name = "Bò xào bông cải xanh, salad dưa leo, canh rong biển và cơm";
  bundleMap.get("day-6-dinner").components.main.label = "Bò xào bông cải xanh";
  ensureFirstItem(bundleMap.get("day-6-dinner").components.soup, { ingredientId: "rong-bien-kho", name: "Rong biển khô", quantity: 12, unit: "g" });
  bundleMap.get("day-6-lunch").components.soup.items = [{ ingredientId: "rau-den", name: "Rau dền", quantity: 450, unit: "g" }];

  const baseBundles = Array.from(bundleMap.values()).filter((bundle) => bundle.dayIndex <= 7).map((bundle) => ({
    ...bundle,
    components: Object.fromEntries(Object.entries(bundle.components).map(([role, component]) => [role, completeSimple(component, role, ingredients)])),
  }));
  const extraBundles = baseBundles.map((bundle, index) => {
    const day = Math.floor(index / 2) + 8;
    const meal = index % 2 === 0 ? "dinner" : "lunch";
    const clone = JSON.parse(JSON.stringify(bundle));
    clone.id = `day-${day}-${meal}`;
    clone.dayIndex = day;
    clone.name = clone.name.replace("cơm", "cơm gạo lứt");
    clone.components.carb.label = "Cơm gạo lứt";
    return clone;
  });
  mealBundlesData.bundles = [...baseBundles, ...extraBundles];

  const sauces = await json("sauces.json");
  const broths = await json("broths.json");
  const saucesById = Object.fromEntries(sauces.sauces.map((item) => [item.id, item]));
  const brothsById = Object.fromEntries(broths.broths.map((item) => [item.id, item]));
  for (const bundle of mealBundlesData.bundles) {
    bundle.nutritionSummary = estimateBundleNutrition(bundle, recipesById, saucesById, brothsById, ingredients);
    bundle.scores = scoreBundle(bundle, bundle.nutritionSummary, recipesById);
    bundle.mealPrepScore = bundle.scores.mealPrepScore;
    bundle.estimatedCost = estimateBundleCost(bundle, recipesById, saucesById, brothsById, ingredients);
    if (!bundle.reheating.temperatureGuidance) bundle.reheating.temperatureGuidance = bundle.reheating.method.includes("Không") ? "Giữ lạnh hoặc dùng ngay; không hâm món sống/salad." : "Hâm đến nóng đều, bốc hơi nhẹ.";
    if (!Number.isFinite(bundle.reheating.maxReheats)) bundle.reheating.maxReheats = bundle.reheating.maxReheatCount ?? 1;
    if (!bundle.reheating.containerRecommendation) bundle.reheating.containerRecommendation = bundle.storage?.separateComponents ? "Hộp riêng cho cơm, món chính, rau và canh; canh dùng hộp chống rò." : "Hộp thủy tinh hoặc hộp chịu nhiệt.";
  }

  const plans = await json("meal-plans.json");
  const plan14 = plans.plans.find((plan) => plan.id === "mau-14-ngay");
  plan14.days = Array.from({ length: 14 }, (_, index) => {
    const day = index + 1;
    return {
      date: new Date(Date.UTC(2026, 6, 27 + index)).toISOString().slice(0, 10),
      dinner: { type: "mealBundle", mealBundleId: `day-${day}-dinner`, servings: 4 },
      lunchNextDay: { type: "mealBundle", mealBundleId: `day-${day}-lunch`, servings: 4 },
    };
  });

  await writeFile(new URL("ingredients.json", DATA), `${JSON.stringify(ingredients, null, 2)}\n`);
  await writeFile(new URL("recipes.json", DATA), `${JSON.stringify(updatedRecipes, null, 2)}\n`);
  await writeFile(new URL("meal-bundles.json", DATA), `${JSON.stringify(mealBundlesData, null, 2)}\n`);
  await writeFile(new URL("meal-plans.json", DATA), `${JSON.stringify(plans, null, 2)}\n`);
}

main();
