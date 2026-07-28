import { readFile, writeFile } from "node:fs/promises";
import { estimateBundleCost, estimateCost, estimateRecipeCost } from "../js/domain/cost-engine.js";
import { estimateBundleNutrition, estimateRecipeNutrition, scoreBundle } from "../js/domain/nutrition-engine.js";

const DATA = new URL("../data/", import.meta.url);
const ILLUSTRATION = {
  fish: "assets/illustrations/fish-cartoon.webp",
  poultry: "assets/illustrations/chicken-cartoon.webp",
  pork: "assets/illustrations/pork-cartoon.webp",
  beef: "assets/illustrations/beef-cartoon.webp",
  tofu: "assets/illustrations/tofu-egg-cartoon.webp",
  egg: "assets/illustrations/tofu-egg-cartoon.webp",
};

const pantryStaples = [
  ["dau-me", "Dầu mè", "pantry-sauce", 90000, "chai-250ml", { bottle: { ml: 250, grams: 250, aliases: ["chai"] }, tablespoon: { ml: 15, grams: 15 } }],
  ["giam-tao", "Giấm táo", "pantry-sauce", 65000, "chai-500ml", { bottle: { ml: 500, grams: 500, aliases: ["chai"] }, tablespoon: { ml: 15, grams: 15 } }],
  ["muoi", "Muối", "pantry-sauce", 12000, "kg", { g: { grams: 1 }, kg: { grams: 1000 }, teaspoon: { grams: 5 } }],
  ["paprika", "Paprika", "herb-spice", 70000, "goi-100g", { g: { grams: 1 }, package: { grams: 100, aliases: ["gói", "goi"] }, teaspoon: { grams: 3 } }],
  ["me-rang", "Mè rang", "herb-spice", 45000, "goi-100g", { g: { grams: 1 }, package: { grams: 100, aliases: ["gói", "goi"] }, teaspoon: { grams: 3 } }],
  ["nam-huong-kho", "Nấm hương khô", "vegetable", 180000, "kg", { g: { grams: 1 }, kg: { grams: 1000 } }],
  ["chat-tao-ngot-monk-fruit", "Chất tạo ngọt monk fruit", "pantry-sauce", 150000, "goi-200g", { g: { grams: 1 }, package: { grams: 200, aliases: ["gói", "goi"] }, teaspoon: { grams: 4 } }],
].map(([id, name, group, amount, unit, unitConversions]) => ({
  id,
  name,
  group,
  season: "quanh-nam",
  priceRef: { amount, unit, currency: "VND", isEstimate: true },
  availability: "sieu-thi",
  storage: "Đậy kín, để nơi khô mát.",
  shelfLifeDays: 180,
  freezable: false,
  substitutes: [],
  healthTags: ["kiem-soat-can-nang"],
  aliases: [],
  storageTips: ["Đóng kín sau khi dùng.", "Kiểm tra mùi và màu trước khi dùng lâu ngày."],
  substitutions: [],
  allergens: [],
  unitConversions,
  nutritionPer100gEstimate: {
    isEstimate: true,
    caloriesKcal: group === "pantry-sauce" && id.includes("dau") ? 884 : id === "me-rang" ? 573 : 25,
    proteinG: id === "me-rang" ? 17 : id.includes("nam") ? 3 : 0,
    carbohydratesG: id.includes("nam") ? 7 : id === "chat-tao-ngot-monk-fruit" ? 100 : 0,
    fatG: group === "pantry-sauce" && id.includes("dau") ? 100 : id === "me-rang" ? 50 : 0,
    saturatedFatG: id.includes("dau") ? 14 : 0,
    fiberG: id === "me-rang" ? 12 : id.includes("nam") ? 3 : 0,
    sodiumMg: id === "muoi" ? 38758 : 5,
  },
}));

async function json(name) {
  return JSON.parse(await readFile(new URL(name, DATA), "utf8"));
}

function recipe(def, ingredients) {
  const source = { ...def, baseServings: 4 };
  return {
    id: def.id,
    slug: def.id,
    name: def.name,
    description: def.description,
    category: def.category,
    cookingMethods: def.methods,
    baseServings: 4,
    prepMinutes: def.prepMinutes,
    cookMinutes: def.cookMinutes,
    difficulty: def.difficulty || "easy",
    estimatedCost: estimateCost([...(def.ingredients || []), ...(def.seasonings || [])], ingredients),
    nutritionEstimate: estimateRecipeNutrition(source, ingredients),
    ingredients: def.ingredients.map((item) => ({ scalable: true, ...item })),
    seasonings: def.seasonings.map((item) => ({ scalable: true, ...item })),
    steps: def.steps,
    storage: {
      method: def.storage || "Để nguội dưới 2 giờ, chia hộp kín và cất ngăn mát.",
      durationDays: def.durationDays || 2,
    },
    reheating: {
      method: def.reheat || "Hâm bằng chảo hoặc lò vi sóng đến nóng đều.",
      temperatureGuidance: "Nóng đều, bốc hơi nhẹ; dùng ngay sau khi hâm.",
      maxReheats: 1,
      containerRecommendation: "Hộp thủy tinh hoặc hộp chịu nhiệt.",
    },
    freezing: { freezable: def.freezable || false, instructions: def.freezable ? "Cấp đông theo khẩu phần, rã đông trong ngăn mát qua đêm." : "Không ưu tiên cấp đông món này.", thawing: def.freezable ? "Rã đông trong ngăn mát, hâm nóng một lần." : "" },
    substitutions: [],
    healthTags: def.healthTags || ["giau-protein"],
    mealPrepTags: def.mealPrepTags || ["hop-com"],
    mealPrepScore: def.mealPrepScore || 76,
    image: ILLUSTRATION[def.category] || "assets/illustrations/kitchen-os-cartoon.webp",
    status: "published",
  };
}

function mainRecipe(id, name, category, methods, protein, aromatics, seasonings, steps, extra = {}) {
  return {
    id,
    name,
    category,
    methods,
    prepMinutes: extra.prepMinutes || 12,
    cookMinutes: extra.cookMinutes || 18,
    description: extra.description || `${name} theo phong cách bữa cơm gia đình, nêm vừa và có thể chia hộp trưa.`,
    ingredients: [protein, ...aromatics],
    seasonings,
    steps,
    healthTags: extra.healthTags || ["giau-protein", "it-beo-bao-hoa"],
    mealPrepScore: extra.mealPrepScore || 78,
    freezable: extra.freezable || false,
  };
}

const additions = [
  mainRecipe("ca-basa-kho-nghe", "Cá basa kho nghệ", "fish", ["kho"], { ingredientId: "ca-basa", name: "Cá basa phi lê", quantity: 650, unit: "g" }, [{ ingredientId: "nghe", name: "Nghệ tươi", quantity: 25, unit: "g" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 30, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 3, unit: "g" }], ["Ướp cá với nghệ, hành tím, nước mắm và tiêu.", "Áp nhẹ cá cho săn mặt.", "Thêm ít nước, kho nhỏ lửa đến khi cá thấm.", "Tắt bếp khi nước kho còn sánh nhẹ."], { mealPrepScore: 82 }),
  mainRecipe("ca-dieu-hong-hap-hanh-gung", "Cá diêu hồng hấp hành gừng", "fish", ["hap"], { ingredientId: "ca-dieu-hong", name: "Cá diêu hồng", quantity: 700, unit: "g" }, [{ ingredientId: "gung", name: "Gừng", quantity: 35, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 50, unit: "g" }], [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 25, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Lót gừng dưới đĩa hấp.", "Đặt cá lên trên và hấp đến chín tới.", "Rưới nước tương ít natri.", "Rắc hành lá, đậy nắp thêm 1 phút."], { cookMinutes: 24, mealPrepScore: 70 }),
  mainRecipe("tom-xao-dau-que", "Tôm xào đậu que", "fish", ["xao"], { ingredientId: "tom-the", name: "Tôm thẻ", quantity: 600, unit: "g" }, [{ ingredientId: "dau-que", name: "Đậu que", quantity: 320, unit: "g" }, { ingredientId: "toi", name: "Tỏi", quantity: 20, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 18, unit: "ml" }, { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 20, unit: "ml" }], ["Chần nhanh đậu que.", "Xào tỏi với tôm đến săn.", "Cho đậu que vào đảo nhanh.", "Nêm nhẹ và tắt bếp khi tôm vừa chín."], { mealPrepScore: 74 }),
  mainRecipe("ca-hoi-ap-chao-gung-chanh", "Cá hồi áp chảo gừng chanh", "fish", ["ap-chao"], { ingredientId: "ca-hoi", name: "Cá hồi phi lê", quantity: 600, unit: "g" }, [{ ingredientId: "gung", name: "Gừng", quantity: 20, unit: "g" }, { ingredientId: "chanh", name: "Chanh", quantity: 1, unit: "quả" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 15, unit: "ml" }, { ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 20, unit: "ml" }], ["Ướp cá với gừng và nước tương.", "Áp chảo mặt da trước nếu có.", "Lật mặt, hạ lửa đến chín vừa.", "Vắt chanh khi tắt bếp."], { mealPrepScore: 68 }),
  mainRecipe("ca-nuc-kho-ca-chua", "Cá nục kho cà chua", "fish", ["kho"], { ingredientId: "ca-nuc", name: "Cá nục", quantity: 700, unit: "g" }, [{ ingredientId: "ca-chua", name: "Cà chua", quantity: 3, unit: "quả" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 35, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 3, unit: "g" }], ["Áp cá cho săn.", "Xào cà chua và hành tím.", "Cho cá vào kho cùng sốt cà chua.", "Kho nhỏ lửa đến khi cá thấm."], { mealPrepScore: 84 }),
  mainRecipe("ga-kho-gung-it-dau", "Gà kho gừng ít dầu", "poultry", ["kho"], { ingredientId: "dui-ga", name: "Đùi gà lóc xương", quantity: 700, unit: "g" }, [{ ingredientId: "gung", name: "Gừng", quantity: 40, unit: "g" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 30, unit: "ml" }, { ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 18, unit: "ml" }], ["Ướp gà với gừng, hành và gia vị.", "Áp chảo cho săn không thêm nhiều dầu.", "Thêm nước nóng và kho nhỏ lửa.", "Kho đến khi sốt bám nhẹ quanh thịt."], { mealPrepScore: 86 }),
  mainRecipe("uc-ga-xao-bong-cai", "Ức gà xào bông cải", "poultry", ["xao"], { ingredientId: "uc-ga", name: "Ức gà", quantity: 700, unit: "g" }, [{ ingredientId: "bong-cai-xanh", name: "Bông cải xanh", quantity: 350, unit: "g" }, { ingredientId: "toi", name: "Tỏi", quantity: 20, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 18, unit: "ml" }, { ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 25, unit: "ml" }], ["Chần bông cải đến xanh giòn.", "Xào ức gà thái lát đến săn.", "Cho bông cải vào đảo nhanh.", "Nêm nhẹ và tắt bếp khi gà chín."], { mealPrepScore: 78 }),
  mainRecipe("ga-ta-ham-bi-do", "Gà ta hầm bí đỏ", "poultry", ["ham"], { ingredientId: "ga-ta", name: "Gà ta", quantity: 700, unit: "g" }, [{ ingredientId: "bi-do", name: "Bí đỏ", quantity: 350, unit: "g" }, { ingredientId: "gung", name: "Gừng", quantity: 20, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 22, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Chần sơ gà nếu cần.", "Hầm gà với gừng đến mềm.", "Cho bí đỏ vào hầm vừa chín.", "Nêm nhẹ và chia phần canh riêng."], { cookMinutes: 42, mealPrepScore: 82 }),
  mainRecipe("ga-sa-ot-ap-chao-nhe", "Gà sả ớt áp chảo nhẹ", "poultry", ["ap-chao"], { ingredientId: "uc-ga", name: "Ức gà", quantity: 700, unit: "g" }, [{ ingredientId: "sa", name: "Sả", quantity: 60, unit: "g" }, { ingredientId: "ot", name: "Ớt", quantity: 8, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 18, unit: "ml" }, { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 25, unit: "ml" }], ["Ướp gà với sả, ớt và nước mắm.", "Áp chảo lửa vừa cho vàng.", "Đậy nắp ngắn để giữ ẩm.", "Cắt lát và để riêng phần hộp trưa."], { mealPrepScore: 80 }),
  mainRecipe("heo-nac-vai-kho-nam-rom", "Heo nạc vai kho nấm rơm", "pork", ["kho"], { ingredientId: "thit-heo-nac-vai", name: "Thịt heo nạc vai", quantity: 620, unit: "g" }, [{ ingredientId: "nam-rom", name: "Nấm rơm", quantity: 250, unit: "g" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 30, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 3, unit: "g" }], ["Ướp thịt với hành tím và gia vị.", "Kho thịt đến vừa mềm.", "Cho nấm rơm vào sau để không nát.", "Kho sánh nhẹ rồi tắt bếp."], { mealPrepScore: 88 }),
  mainRecipe("suon-non-ham-bi-xanh", "Sườn non hầm bí xanh", "pork", ["ham"], { ingredientId: "suon-non", name: "Sườn non", quantity: 650, unit: "g" }, [{ ingredientId: "bi-xanh", name: "Bí xanh", quantity: 400, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 25, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Chần sườn, rửa sạch bọt.", "Hầm sườn đến mềm.", "Cho bí xanh vào nấu vừa chín.", "Nêm nhẹ, thêm hành lá."], { cookMinutes: 45, mealPrepScore: 80 }),
  mainRecipe("thit-heo-xay-sot-ca-chua", "Thịt heo xay sốt cà chua", "pork", ["xao"], { ingredientId: "thit-heo-xay", name: "Thịt heo xay", quantity: 600, unit: "g" }, [{ ingredientId: "ca-chua", name: "Cà chua", quantity: 4, unit: "quả" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 25, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Xào hành tím với thịt heo xay.", "Cho cà chua vào nấu thành sốt.", "Nêm nhẹ, nấu đến thịt chín đều.", "Để sốt sệt để dễ đóng hộp."], { mealPrepScore: 76 }),
  mainRecipe("thit-bam-sot-ca-dau-hu-non", "Thịt bằm sốt cà với đậu hũ non", "pork", ["xao"], { ingredientId: "thit-heo-xay", name: "Thịt heo xay", quantity: 520, unit: "g" }, [{ ingredientId: "dau-hu-non", name: "Đậu hũ non", quantity: 2, unit: "hộp" }, { ingredientId: "ca-chua", name: "Cà chua", quantity: 4, unit: "quả" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 22, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Xào hành tím với thịt bằm đến săn.", "Cho cà chua vào nấu thành sốt mềm.", "Thêm đậu hũ non nhẹ tay để không vỡ nát.", "Nêm vừa, để sốt sệt rồi chia hộp."], { mealPrepScore: 78 }),
  mainRecipe("bo-xao-cai-thia", "Bò xào cải thìa", "beef", ["xao"], { ingredientId: "thit-bo-than", name: "Thịt bò thăn", quantity: 560, unit: "g" }, [{ ingredientId: "cai-thia", name: "Cải thìa", quantity: 450, unit: "g" }, { ingredientId: "toi", name: "Tỏi", quantity: 20, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 18, unit: "ml" }, { ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 28, unit: "ml" }], ["Ướp bò với nước tương.", "Xào cải thìa nhanh với tỏi.", "Xào bò lửa lớn đến vừa chín.", "Trộn lại và tắt bếp ngay."], { mealPrepScore: 72 }),
  mainRecipe("bap-bo-ham-ca-rot", "Bắp bò hầm cà rốt", "beef", ["ham"], { ingredientId: "bap-bo", name: "Bắp bò", quantity: 650, unit: "g" }, [{ ingredientId: "ca-rot", name: "Cà rốt", quantity: 300, unit: "g" }, { ingredientId: "gung", name: "Gừng", quantity: 25, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 25, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Chần bắp bò.", "Hầm cùng gừng đến mềm.", "Cho cà rốt vào nấu vừa chín.", "Thái bò và chia phần nước hầm riêng."], { cookMinutes: 55, mealPrepScore: 84 }),
  mainRecipe("bo-ap-chao-tieu-xanh", "Bò áp chảo tiêu xanh", "beef", ["ap-chao"], { ingredientId: "thit-bo-than", name: "Thịt bò thăn", quantity: 560, unit: "g" }, [{ ingredientId: "tieu", name: "Tiêu", quantity: 6, unit: "g" }, { ingredientId: "toi", name: "Tỏi", quantity: 15, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 18, unit: "ml" }, { ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 22, unit: "ml" }], ["Ướp bò với tiêu và nước tương.", "Áp chảo từng mẻ để không ra nước.", "Nghỉ thịt 3 phút.", "Cắt lát và để riêng rau ăn kèm."], { mealPrepScore: 66 }),
  mainRecipe("dau-hu-non-hap-nam-huong", "Đậu hũ non hấp nấm hương", "tofu", ["hap"], { ingredientId: "dau-hu-non", name: "Đậu hũ non", quantity: 3, unit: "hộp" }, [{ ingredientId: "nam-huong-tuoi", name: "Nấm hương tươi", quantity: 220, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 40, unit: "g" }], [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 30, unit: "ml" }, { ingredientId: "dau-canola", name: "Dầu canola", quantity: 10, unit: "ml" }], ["Cắt đậu hũ non thành miếng lớn.", "Xếp nấm lên trên và hấp nóng.", "Rưới nước tương nóng.", "Rắc hành lá rồi dùng ngay."], { mealPrepScore: 64 }),
  mainRecipe("dau-hu-xao-gia-do", "Đậu hũ xào giá đỗ", "tofu", ["xao"], { ingredientId: "dau-hu", name: "Đậu hũ", quantity: 4, unit: "miếng" }, [{ ingredientId: "gia-do", name: "Giá đỗ", quantity: 350, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 45, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 18, unit: "ml" }, { ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 25, unit: "ml" }], ["Áp chảo đậu hũ cho săn.", "Xào giá đỗ thật nhanh.", "Cho đậu hũ vào đảo với nước tương.", "Rắc hành lá và tắt bếp."], { mealPrepScore: 72 }),
  mainRecipe("dau-hu-kho-ca-chua", "Đậu hũ kho cà chua", "tofu", ["kho"], { ingredientId: "dau-hu", name: "Đậu hũ", quantity: 4, unit: "miếng" }, [{ ingredientId: "ca-chua", name: "Cà chua", quantity: 4, unit: "quả" }, { ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 35, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Áp chảo đậu hũ.", "Nấu cà chua thành sốt.", "Cho đậu vào kho nhỏ lửa.", "Tắt bếp khi sốt bám đều."], { mealPrepScore: 84 }),
  mainRecipe("trung-hap-rau-cu", "Trứng hấp rau củ", "egg", ["hap"], { ingredientId: "trung-ga", name: "Trứng gà", quantity: 6, unit: "quả" }, [{ ingredientId: "ca-rot", name: "Cà rốt", quantity: 120, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 30, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 15, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 1, unit: "g" }], ["Đánh trứng với nước ấm và gia vị.", "Thêm cà rốt băm và hành lá.", "Hấp lửa nhỏ đến mặt trứng vừa đông.", "Nghỉ 3 phút rồi cắt phần."], { mealPrepScore: 58 }),
  mainRecipe("trung-kho-nuoc-tuong", "Trứng kho nước tương ít natri", "egg", ["kho"], { ingredientId: "trung-ga", name: "Trứng gà", quantity: 8, unit: "quả" }, [{ ingredientId: "hanh-tim", name: "Hành tím", quantity: 30, unit: "g" }, { ingredientId: "gung", name: "Gừng", quantity: 15, unit: "g" }], [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 35, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Luộc trứng và bóc vỏ.", "Phi hành gừng thật nhẹ.", "Kho trứng với nước tương pha loãng.", "Tắt bếp khi trứng thấm màu nhạt."], { mealPrepScore: 78 }),
  mainRecipe("ca-thu-hap-sa", "Cá thu hấp sả", "fish", ["hap"], { ingredientId: "ca-thu", name: "Cá thu", quantity: 620, unit: "g" }, [{ ingredientId: "sa", name: "Sả", quantity: 60, unit: "g" }, { ingredientId: "gung", name: "Gừng", quantity: 25, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 20, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Lót sả và gừng dưới xửng.", "Đặt cá lên hấp chín tới.", "Rưới nước mắm pha loãng.", "Đậy nắp 1 phút rồi dùng nóng."], { mealPrepScore: 70 }),
  mainRecipe("uc-ga-hap-la-chanh", "Ức gà hấp lá chanh", "poultry", ["hap"], { ingredientId: "uc-ga", name: "Ức gà", quantity: 700, unit: "g" }, [{ ingredientId: "chanh", name: "Chanh", quantity: 1, unit: "quả" }, { ingredientId: "gung", name: "Gừng", quantity: 25, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 18, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Ướp ức gà với gừng và tiêu.", "Hấp đến khi chín vừa.", "Vắt chanh sau khi tắt bếp.", "Xé hoặc cắt lát để chia hộp."], { mealPrepScore: 72 }),
  mainRecipe("heo-ap-chao-sa", "Heo áp chảo sả", "pork", ["ap-chao"], { ingredientId: "thit-heo-nac-vai", name: "Thịt heo nạc vai", quantity: 620, unit: "g" }, [{ ingredientId: "sa", name: "Sả", quantity: 60, unit: "g" }, { ingredientId: "toi", name: "Tỏi", quantity: 20, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 18, unit: "ml" }, { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 26, unit: "ml" }], ["Ướp thịt với sả tỏi.", "Áp chảo từng lát đến vàng.", "Hạ lửa cho thịt chín đều.", "Để nguội nhẹ trước khi đóng hộp."], { mealPrepScore: 74 }),
  mainRecipe("bo-kho-gung-cai-bo-xoi", "Bò kho gừng cải bó xôi", "beef", ["kho"], { ingredientId: "bap-bo", name: "Bắp bò", quantity: 620, unit: "g" }, [{ ingredientId: "cai-bo-xoi", name: "Cải bó xôi", quantity: 320, unit: "g" }, { ingredientId: "gung", name: "Gừng", quantity: 35, unit: "g" }], [{ ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 28, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 2, unit: "g" }], ["Kho bắp bò cùng gừng đến mềm.", "Tách phần bò ra nghỉ.", "Trụng cải bó xôi riêng.", "Ăn kèm để giảm cảm giác ngấy."], { cookMinutes: 48, mealPrepScore: 78 }),
  mainRecipe("dau-hu-ap-chao-sa", "Đậu hũ áp chảo sả", "tofu", ["ap-chao"], { ingredientId: "dau-hu", name: "Đậu hũ", quantity: 4, unit: "miếng" }, [{ ingredientId: "sa", name: "Sả", quantity: 50, unit: "g" }, { ingredientId: "toi", name: "Tỏi", quantity: 15, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 18, unit: "ml" }, { ingredientId: "nuoc-tuong-it-natri", name: "Nước tương ít natri", quantity: 25, unit: "ml" }], ["Thấm khô đậu hũ.", "Áp chảo đến vàng.", "Phi sả tỏi với ít dầu.", "Áo sả lên đậu và tắt bếp."], { mealPrepScore: 80 }),
  mainRecipe("trung-chien-rau-ngot-it-dau", "Trứng rau ngót áp chảo ít dầu", "egg", ["ap-chao"], { ingredientId: "trung-ga", name: "Trứng gà", quantity: 6, unit: "quả" }, [{ ingredientId: "rau-ngot", name: "Rau ngót", quantity: 180, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 25, unit: "g" }], [{ ingredientId: "dau-canola", name: "Dầu canola", quantity: 12, unit: "ml" }, { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 12, unit: "ml" }], ["Băm rau ngót thật nhỏ.", "Đánh trứng với rau và gia vị.", "Áp chảo lớp mỏng ít dầu.", "Cắt miếng và để riêng canh."], { mealPrepScore: 60 }),
  mainRecipe("tom-hap-gung-hanh", "Tôm hấp gừng hành", "fish", ["hap"], { ingredientId: "tom-the", name: "Tôm thẻ", quantity: 650, unit: "g" }, [{ ingredientId: "gung", name: "Gừng", quantity: 30, unit: "g" }, { ingredientId: "hanh-la", name: "Hành lá", quantity: 45, unit: "g" }], [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 18, unit: "ml" }, { ingredientId: "tieu", name: "Tiêu", quantity: 1, unit: "g" }], ["Xếp gừng dưới đĩa.", "Hấp tôm đến vừa chuyển màu.", "Rắc hành lá và đậy nắp 1 phút.", "Để nguội nhanh nếu làm hộp trưa."], { mealPrepScore: 66 }),
];

const vegetableComponents = [
  { label: "Rau muống luộc", items: [{ ingredientId: "rau-muong", name: "Rau muống", quantity: 500, unit: "g" }] },
  { label: "Cải thìa hấp", items: [{ ingredientId: "cai-thia", name: "Cải thìa", quantity: 480, unit: "g" }] },
  { label: "Bông cải xanh hấp", items: [{ ingredientId: "bong-cai-xanh", name: "Bông cải xanh", quantity: 450, unit: "g" }] },
  { label: "Salad dưa leo xà lách", items: [{ ingredientId: "dua-leo", name: "Dưa leo", quantity: 300, unit: "g" }, { ingredientId: "xa-lach", name: "Xà lách", quantity: 220, unit: "g" }] },
  { label: "Cải bó xôi luộc", items: [{ ingredientId: "cai-bo-xoi", name: "Cải bó xôi", quantity: 450, unit: "g" }] },
  { label: "Đậu que luộc", items: [{ ingredientId: "dau-que", name: "Đậu que", quantity: 420, unit: "g" }] },
];

const soupComponents = [
  { label: "Canh bí xanh", items: [{ ingredientId: "bi-xanh", name: "Bí xanh", quantity: 420, unit: "g" }] },
  { label: "Canh bí đỏ", items: [{ ingredientId: "bi-do", name: "Bí đỏ", quantity: 380, unit: "g" }] },
  { label: "Canh rau ngót", items: [{ ingredientId: "rau-ngot", name: "Rau ngót", quantity: 420, unit: "g" }] },
  { label: "Canh cà chua", items: [{ ingredientId: "ca-chua", name: "Cà chua", quantity: 3, unit: "quả" }] },
  { label: "Canh rong biển", items: [{ ingredientId: "rong-bien-kho", name: "Rong biển khô", quantity: 14, unit: "g" }] },
  { label: "Canh rau dền", items: [{ ingredientId: "rau-den", name: "Rau dền", quantity: 420, unit: "g" }] },
];

function simple(component, role, ingredients) {
  const items = role === "soup" ? [{ ingredientId: "thit-heo-xay", name: "Thịt heo xay", quantity: 90, unit: "g" }, ...component.items] : component.items;
  const seasonings = role === "soup"
    ? [{ ingredientId: "hanh-la", name: "Hành lá", quantity: 20, unit: "g" }, { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 12, unit: "ml" }]
    : [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 8, unit: "ml" }];
  const method = role === "soup" ? "canh" : /salad/i.test(component.label) ? "salad" : /hấp/i.test(component.label) ? "hap" : "luoc";
  return {
    kind: role === "carb" ? "carb" : "simple",
    label: component.label,
    name: component.label,
    description: `${component.label} cho mâm cơm 4 người.`,
    items,
    ingredients: items,
    seasonings,
    waterAmount: role === "soup" ? { quantity: 750, unit: "ml" } : null,
    steps: role === "soup" ? ["Rửa và cắt nguyên liệu.", "Đun sôi nước dùng hoặc nước lọc.", "Nấu đến vừa mềm.", "Nêm nhẹ và tắt bếp."] : ["Rửa sạch nguyên liệu.", method === "hap" ? "Hấp đến vừa chín." : method === "salad" ? "Để ráo và giữ lạnh." : "Luộc đến vừa chín.", "Để ráo trước khi đóng hộp.", "Để riêng khỏi cơm và món mặn."],
    prepMinutes: 8,
    cookMinutes: role === "soup" ? 14 : method === "salad" ? 0 : 8,
    storage: { durationHours: role === "soup" ? 20 : method === "salad" ? 8 : 20, instructions: role === "soup" ? "Để nguội, đựng hộp chống rò." : "Để nguội, đựng riêng để tránh hấp hơi." },
    reheating: { method: method === "salad" ? "Không hâm." : role === "soup" ? "Hâm đến sôi nhẹ." : "Hâm nhẹ hoặc dùng nguội.", temperatureGuidance: method === "salad" ? "Giữ lạnh đến khi dùng." : "Nóng đều, dùng ngay.", maxReheats: method === "salad" ? 0 : 1, containerRecommendation: "Hộp riêng, kín nắp." },
    nutritionEstimate: estimateRecipeNutrition({ ingredients: items, seasonings, baseServings: 4 }, ingredients),
    costEstimate: estimateCost([...items, ...seasonings], ingredients),
    healthTags: ["giau-chat-xo"],
    mealPrepScore: role === "soup" ? 78 : method === "salad" ? 58 : 72,
  };
}

function carb(ingredients, label = "Cơm gạo lứt") {
  const items = [{ ingredientId: "gao-lut", name: "Gạo lứt", quantity: 320, unit: "g" }];
  return {
    kind: "carb",
    type: "brown-rice",
    label,
    name: label,
    description: `${label} nấu một lần cho bữa tối và hộp trưa.`,
    items,
    ingredients: items,
    seasonings: [],
    steps: ["Vo gạo nhẹ tay.", "Nấu với lượng nước phù hợp.", "Xới tơi và làm nguội nhanh.", "Chia phần riêng khỏi món nước."],
    prepMinutes: 5,
    cookMinutes: 25,
    storage: { durationHours: 24, instructions: "Làm nguội nhanh, đựng hộp kín." },
    reheating: { method: "Hâm với vài giọt nước.", temperatureGuidance: "Nóng đều, bốc hơi.", maxReheats: 1, containerRecommendation: "Hộp cơm chịu nhiệt." },
    nutritionEstimate: estimateRecipeNutrition({ ingredients: items, seasonings: [], baseServings: 4 }, ingredients),
    costEstimate: estimateCost(items, ingredients),
    healthTags: ["kiem-soat-can-nang"],
    mealPrepScore: 82,
  };
}

function bundle(id, dayIndex, slot, recipeId, recipesById, ingredients) {
  const main = recipesById[recipeId];
  const veg = vegetableComponents[(dayIndex + (slot === "lunch" ? 2 : 0)) % vegetableComponents.length];
  const soup = soupComponents[(dayIndex + (slot === "lunch" ? 3 : 1)) % soupComponents.length];
  const timeline = main.cookingMethods.includes("hap") ? ["wash-veg", "start-rice", "steam-main", "cook-soup", "pack-lunch"] : main.cookingMethods.includes("kho") || main.cookingMethods.includes("ham") ? ["wash-veg", "start-rice", "start-kho", "cook-soup", "pack-lunch"] : ["wash-veg", "start-rice", "pan-sear-main", "cook-soup", "pack-lunch"];
  return {
    id,
    name: `${main.name}, ${veg.label.toLowerCase()}, ${soup.label.toLowerCase()} và cơm`,
    dayIndex,
    slot,
    servings: 4,
    components: {
      main: { kind: "recipe", recipeId, label: main.name },
      vegetable: simple(veg, "vegetable", ingredients),
      soup: simple(soup, "soup", ingredients),
      carb: carb(ingredients),
    },
    sauceRequirements: [],
    brothRequirements: dayIndex % 4 === 0 ? [{ brothId: "chicken-broth", quantity: 400, unit: "ml", whenToAdd: "Dùng cho canh trong bữa", optional: false, substitute: "Có thể thay bằng nước lọc và nêm nhạt hơn." }] : [],
    timelineTasks: timeline,
    storage: { separateComponents: true, instructions: "Đóng riêng món chính, rau, canh và cơm; làm nguội dưới 2 giờ trước khi cất ngăn mát." },
    reheating: { method: "Hâm món chính, cơm và canh riêng; rau hâm nhẹ hoặc dùng nguội tùy món.", temperatureGuidance: "Nóng đều, bốc hơi nhẹ; chỉ hâm một lần.", maxReheats: 1, containerRecommendation: "Hộp thủy tinh hoặc hộp chịu nhiệt, canh dùng hộp chống rò." },
  };
}

async function main() {
  const ingredients = await json("ingredients.json");
  const ingredientMap = new Map(ingredients.map((item) => [item.id, item]));
  for (const staple of pantryStaples) {
    if (!ingredientMap.has(staple.id)) ingredients.push(staple);
  }
  const recipes = await json("recipes.json");
  const recipeMap = new Map(recipes.map((item) => [item.id, item]));
  for (const def of additions) recipeMap.set(def.id, recipe(def, ingredients));
  const updatedRecipes = Array.from(recipeMap.values()).map((item) => ({
    ...item,
    estimatedCost: estimateRecipeCost(item, ingredients),
    nutritionEstimate: estimateRecipeNutrition(item, ingredients),
  }));
  const recipesById = Object.fromEntries(updatedRecipes.map((item) => [item.id, item]));

  const mealBundlesData = await json("meal-bundles.json");
  const bundleMap = new Map(mealBundlesData.bundles.map((item) => [item.id, item]));
  const addedIds = additions.map((item) => item.id);
  let cursor = 0;
  for (let day = 15; day <= 30; day += 1) {
    for (const slot of ["dinner", "lunch"]) {
      const id = `day-${day}-${slot}`;
      bundleMap.set(id, bundle(id, day, slot, addedIds[cursor % addedIds.length], recipesById, ingredients));
      cursor += 1;
    }
  }
  const sauces = await json("sauces.json");
  const broths = await json("broths.json");
  const saucesById = Object.fromEntries(sauces.sauces.map((item) => [item.id, item]));
  const brothsById = Object.fromEntries(broths.broths.map((item) => [item.id, item]));
  const updatedBundles = Array.from(bundleMap.values()).sort((a, b) => (a.dayIndex || 0) - (b.dayIndex || 0) || String(a.slot || "").localeCompare(String(b.slot || "")));
  for (const item of updatedBundles) {
    item.nutritionSummary = estimateBundleNutrition(item, recipesById, saucesById, brothsById, ingredients);
    item.scores = scoreBundle(item, item.nutritionSummary, recipesById);
    item.mealPrepScore = item.scores.mealPrepScore;
    item.estimatedCost = estimateBundleCost(item, recipesById, saucesById, brothsById, ingredients);
  }
  mealBundlesData.bundles = updatedBundles;

  const plans = await json("meal-plans.json");
  const startDate = "2026-07-27";
  const plan30 = {
    id: "mau-30-ngay",
    name: "Mẫu 30 ngày hoàn chỉnh",
    description: "Kế hoạch 30 ngày không chỉ lặp lại 7 ngày; có luân phiên cá, gà, heo, bò, đậu hũ và trứng.",
    planType: "curated",
    isProtected: false,
    sourcePlanId: null,
    generatedAt: null,
    generatorVersion: null,
    startDate,
    durationDays: 30,
    days: Array.from({ length: 30 }, (_, index) => {
      const day = index + 1;
      return {
        date: new Date(Date.UTC(2026, 6, 27 + index)).toISOString().slice(0, 10),
        dinner: { type: "mealBundle", mealBundleId: `day-${day}-dinner`, servings: 4 },
        lunchNextDay: { type: "mealBundle", mealBundleId: `day-${day}-lunch`, servings: 4 },
      };
    }),
  };
  const existing = plans.plans.findIndex((plan) => plan.id === plan30.id);
  if (existing >= 0) plans.plans[existing] = plan30;
  else plans.plans.push(plan30);

  await writeFile(new URL("ingredients.json", DATA), `${JSON.stringify(ingredients, null, 2)}\n`);
  await writeFile(new URL("recipes.json", DATA), `${JSON.stringify(updatedRecipes, null, 2)}\n`);
  await writeFile(new URL("meal-bundles.json", DATA), `${JSON.stringify(mealBundlesData, null, 2)}\n`);
  await writeFile(new URL("meal-plans.json", DATA), `${JSON.stringify(plans, null, 2)}\n`);
}

main();
