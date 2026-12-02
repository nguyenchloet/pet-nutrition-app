
const navButtons = document.querySelectorAll("nav button");
const pages = document.querySelectorAll(".page");

navButtons.forEach(button => {
  button.addEventListener("click", () => {
    const selectedPage = button.dataset.page;

    pages.forEach(page => {
      page.classList.toggle(
        "active",
        page.id === selectedPage
      );
    });

    navButtons.forEach(navButton => {
      navButton.classList.toggle(
        "active",
        navButton === button
      );
    });
  });
});

const feedingsHeading = document.querySelector("#tonight h2");

const today = new Date();

const formattedDate = today.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric"
});

feedingsHeading.textContent = `Today's Feedings — ${formattedDate}`;

const proteinSelect = document.getElementById("protein");

const wetFoodSelect = document.getElementById("wetFoodType");

/* Update wet food flavors based on selection: Balance.IT or canned food (Halo) */
function updateWetFoodFlavors() {
    const selectedType = wetFoodSelect.value;

    proteinSelect.replaceChildren();

    const flavors = selectedType === "canned" ? ["chicken", "salmon", "turkey"] : ["chicken", "turkey"];

    flavors.forEach(flavor => {
        const option = document.createElement("option");
        option.value = flavor;
        option.textContent = flavor.charAt(0).toUpperCase() + flavor.slice(1);
        proteinSelect.appendChild(option);
    });
}

wetFoodSelect.addEventListener("change", updateWetFoodFlavors);

updateWetFoodFlavors();

/* Data for pets and their recipes 20261106 */

const DEFAULT_PETS = [
    { id: "annie", name: "Annie", species: "cat", birthdate: "2017-12-24", dailyCalories: 235.9 },
    { id: "gus", name: "Gus", species: "cat", birthdate: "2023-04-10", dailyCalories: 262.1 }
];

const PETS_STORAGE_KEY = "pets";

function loadPets() {
    const saved = localStorage.getItem(PETS_STORAGE_KEY);

    if (saved === null) {
        return DEFAULT_PETS.map(pet => ({...pet}));
    }

    try {
        const parsed = JSON.parse(saved);

        if (!Array.isArray(parsed)) {
            throw new Error("Saved pets must be an array.");
        }

        return parsed;
    } catch (error) {
        console.error("Unable to load saved pet profiles:", error);
        return DEFAULT_PETS.map(pet => ({...pet}));
    }
}

function savePets() {
    localStorage.setItem(PETS_STORAGE_KEY, JSON.stringify(pets));
}

let pets = loadPets();

function isActivePet(pet) {
    return (pet.trackingStatus ?? "active") === "active";
}

function getPetDisplayName(pet) {
    return pet.nickname?.trim() || pet.name;
}

function validatePetDisplayNames(petList) {
    const activePets = petList.filter(isActivePet);
    const displayNames = new Set();

    for (const pet of activePets) {
        const displayName = getPetDisplayName(pet)
            .trim()
            .toLowerCase();

        if (displayNames.has(displayName)) {
            return `Multiple active pets would appear as "${getPetDisplayName(pet)}". Please give them distinct nicknames.`;
        }

        displayNames.add(displayName);
    }

    return null;
}

const weightForm = document.getElementById("weightForm");
const weightPetSelect = document.getElementById("weightPet");
const weightDateInput = document.getElementById("weightDate");

weightDateInput.value = new Date().toLocaleDateString("en-CA");

weightForm.addEventListener("submit", event => {
    event.preventDefault();

    const petId = weightPetSelect.value;
    const enteredWeight = Number(
        document.getElementById("weightValue").value
    );

    const selectedUnit = document.getElementById("weightUnit").value;

    const weight = convertWeight(
        enteredWeight,
        selectedUnit,
        "lb"
    );

    const date = weightDateInput.value;
    const notes = document.getElementById("weightNotes").value.trim();

    const today = new Date().toLocaleDateString("en-CA");

    if (!pets.some(pet => pet.id === petId && isActivePet(pet))) {
        alert("Please select a valid pet.");
        return;
    }

    if (!Number.isFinite(weight) || weight <= 0) {
        alert("Please enter a valid weight greater than zero.");
        return;
    }

    if (!date || date > today) {
        alert("Please select a valid date that is not in the future.");
        return;
    }

    const record = {
        id: crypto.randomUUID(),
        petId,
        date,
        weight,
        unit: "lb",
        notes
    };

    const history = JSON.parse(
        localStorage.getItem("weightHistory") || "[]"
    );

    history.push(record);

    localStorage.setItem(
        "weightHistory",
        JSON.stringify(history)
    );

    weightForm.reset();
    weightDateInput.value = today;

    displayWeightHistory();
    displayWeightChart();
    displayWeighInReminders();
    alert("Weight record saved successfully.");
});

/* Edit and save weight record */
function updateWeightRecord(recordId, changes) {
    const history = JSON.parse(localStorage.getItem("weightHistory") || "[]");

    const record = history.find(item => item.id === recordId);

    if (!record) {
        console.error("Weight record not found.");
        return false;
    }

    Object.assign(record, changes);

    localStorage.setItem(
        "weightHistory",
        JSON.stringify(history)
    );

    displayWeightHistory();
    displayWeightChart();
    displayWeighInReminders();
    return true;
}

/* export weight history to csv */
function exportWeightHistory() {
    const history = JSON.parse(
        localStorage.getItem("weightHistory") || "[]"
    );

    const exportUnit = document.getElementById("chartWeightUnit").value;

    if (history.length === 0) {
        alert("No weight record available to export.");
        return;
    }

    const headers = ["Date", "Pet ID", "Pet", `Weight (${exportUnit})`, "Notes"];

    const escapeCSV = value => {
        const text = String(value ?? "");
        return `"${text.replace(/"/g, '""')}`;
    };
    const rows = history
        .sort((a,b) => a.date.localeCompare(b.date))
        .map(record => {
            const pet = pets.find(p => p.id === record.petId);

            const convertedWeight = convertWeight(
                Number(record.weight),
                "lb",
                exportUnit
            );

            return [
                record.date,
                record.petId,
                pet ? getPetDisplayName(pet) : record.petId,
                convertedWeight.toFixed(2),
                record.notes
            ];
        });

        const csv = [
            headers.map(escapeCSV).join(","),
            ...rows.map(row => row.map(escapeCSV).join(","))
        ].join("\r\n");

        const blob = new Blob(["\uFEFF", csv], {
            type: "text/csv;charset=utf-8;"
        });

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;

        const currentDate = new Date().toLocaleDateString("en-CA");
        link.download = `pet-weight-history-${exportUnit}-${currentDate}.csv`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
}

/* Weigh-in reminder preference logic */
const REMINDER_SETTINGS_KEY = "weighInReminderSettings";

const weighInReminderEnabled = document.getElementById("weighInReminderEnabled");
const weighInReminderDay = document.getElementById("weighInReminderDay");
const weighInReminderSettings = document.getElementById("weighInReminderSettings");

function getWeighInReminderSettings() {
    const saved = JSON.parse(
        localStorage.getItem(REMINDER_SETTINGS_KEY) || "{}"
    );

    return {
        enabled: saved.enabled !== false,
        day: Number.isInteger(saved.day) && saved.day >= 1 && saved.day <= 31
            ? saved.day
            : 1,
        dismissed: saved.dismissed || {}
    };
}

function saveWeighInReminderSettings(settings) {
    localStorage.setItem(
        REMINDER_SETTINGS_KEY,
        JSON.stringify(settings)
    );
}

function initializeWeighInReminderSettings() {
    for (let day = 1; day <= 31; day++) {
        const option = document.createElement("option");
        option.value = String(day);
        option.textContent = String(day);
        weighInReminderDay.appendChild(option);
    }
    const settings = getWeighInReminderSettings();

    weighInReminderEnabled.checked = settings.enabled;
    weighInReminderDay.value = String(settings.day);
    weighInReminderSettings.hidden = !settings.enabled;

    weighInReminderEnabled.addEventListener("change", () => {
        const updated = getWeighInReminderSettings();
        updated.enabled = weighInReminderEnabled.checked;

        /* toggle weigh-in reminders to reset dismissals */
        if (updated.enabled) {
            updated.dismissed = {};
        }

        saveWeighInReminderSettings(updated);

        weighInReminderSettings.hidden = !updated.enabled;
        displayWeighInReminders();
    });

    weighInReminderDay.addEventListener("change", () => {
        const updated = getWeighInReminderSettings();
        updated.day = Number(weighInReminderDay.value);

        saveWeighInReminderSettings(updated);
        displayWeighInReminders();
    });
}

/* Get last weigh in to calculate weigh in alert scheduling */
function getLastWeighIn(petId) {
    const history = JSON.parse(
        localStorage.getItem("weightHistory") || "[]"
    );

    const petRecords = history.filter(record =>
        record.petId === petId && record.date
    );

    if (petRecords.length === 0) {
        return null;
    }

    petRecords.sort((a,b) => b.date.localeCompare(a.date));

    return petRecords[0].date;
}

function displayWeighInReminders() {
    const container = document.getElementById("weighInReminders");
    if (!container) return;

    container.replaceChildren();

    const settings = getWeighInReminderSettings();
    if (!settings.enabled) {
        const message = document.createElement("p");
        message.textContent = "Monthly weigh-in reminders are disabled.";
        container.appendChild(message);
        return;
    }

    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;

    // Clamp the selected day to the last day of shorter months.
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
    const reminderDay = Math.min(settings.day, lastDayOfMonth);

    const reminderDate = new Date(year, month, reminderDay);
    const reminderDateText = reminderDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
    });

    const history = JSON.parse(
        localStorage.getItem("weightHistory") || "[]"
    );

    pets.filter(isActivePet).forEach(pet => {
        const monthlyRecords = history
            .filter(record =>
                record.petId === pet.id &&
                typeof record.date === "string" &&
                record.date.startsWith(`${monthKey}-`)
            )
            .sort((a,b) => b.date.localeCompare(a.date));

            const latest = monthlyRecords[0];

        const dismissalKey = `${monthKey}:${pet.id}`;

        const dismissed = Boolean(settings.dismissed[dismissalKey]);

        const reminder = document.createElement("div");
        reminder.className = "weigh-in-reminder";

        const message = document.createElement("p");

        if (latest) {
            message.textContent =
                `${getPetDisplayName(pet)}: Complete — weighed ${latest.date}, ${latest.weight} ${latest.unit || "lb"}`;
        } else if (dismissed) {
            message.textContent = `${getPetDisplayName(pet)}: Dismissed this month`;
        } else if (today.getDate() < reminderDay) {
            message.textContent =
                `${getPetDisplayName(pet)}: Not weighed this month — due ${reminderDateText}`;
        } else {
            message.textContent = `${getPetDisplayName(pet)}: Weigh-in due`;
        }

        reminder.appendChild(message);

        if (!latest && !dismissed && today.getDate() >= reminderDay) {
            const dismissButton = document.createElement("button");
            dismissButton.type = "button";
            dismissButton.textContent = "Dismiss";

            dismissButton.addEventListener("click", () => {
                const updated = getWeighInReminderSettings();

                updated.dismissed[dismissalKey] = true;

                saveWeighInReminderSettings(updated);
                displayWeighInReminders();
            });

            reminder.appendChild(dismissButton);
        }
        container.appendChild(reminder);
    });
}

function displayWeightHistory() {
    const container = document.getElementById("weightHistory");
    const displayUnit = document.getElementById("chartWeightUnit").value;

    const history = JSON.parse(
        localStorage.getItem("weightHistory") || "[]"
    );

    container.replaceChildren();

    if (history.length === 0) {
        const message = document.createElement("p");
        message.textContent = "No weight records saved yet.";
        container.appendChild(message);
        return;
    }

    history.sort((a, b) => b.date.localeCompare(a.date));

    const table = document.createElement("table");
    table.className = "weight-history-table";

    const header = document.createElement("thead");
    const headerRow = document.createElement("tr");

    ["Date", "Pet", "Weight", "Notes", "Actions"].forEach(label => {
        const th = document.createElement("th");
        th.textContent = label;
        headerRow.appendChild(th);
    });

    header.appendChild(headerRow);
    table.appendChild(header);

    const tbody = document.createElement("tbody");

    history.forEach(record => {
        const row = document.createElement("tr");

        const pet = pets.find(pet => pet.id === record.petId);

        const dateCell = document.createElement("td");
        dateCell.textContent = record.date || "Unknown date";

        const petCell = document.createElement("td");
        petCell.textContent =  pet ? getPetDisplayName(pet) : (record.petId || "Unknown pet");

        const weightCell = document.createElement("td");
        weightCell.textContent = formatWeight(
            convertWeight(Number(record.weight), "lb", displayUnit), displayUnit
        );

        const notesCell = document.createElement("td");
        notesCell.textContent = record.notes || "—";

        const actionsCell = document.createElement("td");
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "Edit"; 
        editButton.addEventListener("click", () => {
            const newWeightInput = prompt(`Enter a new weight for ${pet ? getPetDisplayName(pet) : "this pet"} (${displayUnit}):`,
                convertWeight(Number(record.weight), "lb", displayUnit).toFixed(2));

            if (newWeightInput === null) return;
            if (
                newWeightInput.trim() === "" ||
                !Number.isFinite(Number(newWeightInput)) ||
                Number(newWeightInput) <= 0
            ) {
                alert("Please enter a valid weight greater than zero.");
                return;
            }

            const newWeight = convertWeight(
                Number(newWeightInput),
                displayUnit,
                "lb"
            );

            const newDate = prompt(
                "Enter the weigh-in date (YYYY-MM-DD):", 
                record.date
            );

            if (newDate === null) return;

            const today = new Date().toLocaleDateString("en-CA");
            const datePattern = /^\d{4}-\d{2}-\d{2}$/;

            const parsedDate = new Date(`${newDate}T12:00:00`);

            if (
                !datePattern.test(newDate) ||
                Number.isNaN(parsedDate.getTime()) ||
                parsedDate.toLocaleDateString("en-CA") !== newDate ||
                newDate > today
            ) {
                alert("Enter a valid date that is not in the future.");
                return;
            }

            const newNotes = prompt(
                "Enter notes for this weight record:",
                record.notes || ""
            );

            if (newNotes === null) return;

            updateWeightRecord(record.id, {
                weight: newWeight,
                date: newDate,
                notes: newNotes.trim()
            });
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", () => {
            const confirmed = confirm(
                `Permanently delete ${ pet ? getPetDisplayName(pet) : "this pet"}'s weight record from ${record.date}?`
            );
            if (!confirmed) return;

            const deleted = deleteWeightRecord(record.id);

            if (!deleted) {
                alert("Unable to delete the weight record.");
            }
        });

        actionsCell.append(editButton, deleteButton);

        row.append(dateCell, petCell, weightCell, notesCell, actionsCell);
        tbody.appendChild(row);

    });

    table.appendChild(tbody);
    container.appendChild(table);

    const exportButton = document.createElement("button");
    exportButton.type = "button";
    exportButton.textContent = "Export Weight History (CSV)";
    exportButton.className = "export-weight-button";

    exportButton.addEventListener("click", exportWeightHistory);

    container.appendChild(exportButton);
}

function deleteWeightRecord(recordId) {
    const history = JSON.parse(
        localStorage.getItem("weightHistory") || "[]"
    );

    const updatedHistory = history.filter(
        record => record.id !== recordId
    );

    if (updatedHistory.length === history.length) {
        console.error("Weight record not found:", recordId);
        return false;
    }

    localStorage.setItem(
        "weightHistory",
        JSON.stringify(updatedHistory)
    );

    displayWeightHistory();
    displayWeightChart();
    displayWeighInReminders();

    return true;
}

let weightChart = null;

function displayWeightChart() {
    const canvas = document.getElementById("weightChart");
    const selectedPetId = weightChartFilter.value;
    const displayUnit = document.getElementById("chartWeightUnit").value;

    const history = JSON.parse(
        localStorage.getItem("weightHistory") || "[]"
    );

    const visiblePets = selectedPetId === "all"
        ? pets
        : pets.filter(pet => pet.id === selectedPetId);

    const colors = [
        "#2563eb",
        "#dc2626",
        "#16a34a",
        "#9333ea",
        "#ea580c",
        "#0891b2"
    ];

    const datasets = visiblePets.map((pet, index) => {
        const records = history
            .filter(record =>
                record.petId === pet.id &&
                record.date &&
                Number.isFinite(Number(record.weight)) &&
                Number(record.weight) > 0
            )
            .sort((a, b) => a.date.localeCompare(b.date));

        return {
            petId: pet.id,
            label: getPetDisplayName(pet),
            data: records.map(record => ({
                x: record.date,
                y: convertWeight(Number(record.weight),
                "lb",
                displayUnit)
            })),
            borderColor: colors[index % colors.length],
            backgroundColor: colors[index % colors.length],
            tension: 0.2,
            pointRadius: 4,
            pointHoverRadius: 6,
            fill: false
        };
    });

    if (weightChart) {
        weightChart.destroy();
    }

    weightChart = new Chart(canvas, {
        type: "line",
        data: { datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: "nearest",
                intersect: false
            },
            plugins: {
                legend: {
                    display: datasets.length > 1
                },
                tooltip: {
                    callbacks: {
                        label: context => {
                            const petId = context.dataset.petId;
                            const pet = pets.find(p => p.id === petId);

                        const measurementDate = context.raw.x;

                        const age = calculateAgeOnDate(
                            pet?.birthdate,
                            measurementDate
                        );

                        return [
                            `Weight: ${formatWeight(context.parsed.y, displayUnit)}`,
                            `Age: ${age}`
                        ];
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: "time",
                    time: {
                        unit: "year",
                        tooltipFormat: "MMM d, yyyy"
                    },
                    title: {
                        display: true,
                        text: "Date"
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: `Weight (${displayUnit})`
                    }
                }
            }
        }
    });
}

const KG_PER_LB = 0.45359237;

function convertWeight(weight, fromUnit, toUnit) {
    if (fromUnit === toUnit) {
        return weight;
    }

    if (fromUnit === "lb" && toUnit === "kg") {
        return weight * KG_PER_LB;
    }

    if (fromUnit === "kg" && toUnit === "lb") {
        return weight / KG_PER_LB;
    }

    throw new Error("Unsupported weight unit");
}

function formatWeight(weight, unit) {
    return `${weight.toFixed(2)} ${unit}`;
}

function calculateAgeOnDate(birthDate, measurementDate) {
    if (!birthDate || !measurementDate) {
        return "Age unknown";
    }

    const [birthYear, birthMonth, birthDay] = birthDate.split("-").map(Number);
    const [year, month, day] = measurementDate.split("-").map(Number);

    let years = year - birthYear;
    let months = month - birthMonth;

    if (day < birthDay) {
        months--;
    }

    if (months < 0) {
        years--;
        months += 12;
    }

    if (years < 0) {
        return "Age unknown";
    }

    return `${years} years, ${months} months`;
}

weightChartFilter.addEventListener("change", displayWeightChart);
document
    .getElementById("chartWeightUnit")
    .addEventListener("change", () => {
        displayWeightChart();
        displayWeightHistory();
    });

displayWeightChart();
displayWeightHistory();
initializeWeighInReminderSettings();
displayWeighInReminders();

const recipes = {
  chicken: {
    annie: {
       id: "14940796",
            calories: 235.9,
            ingredients: [
                { name: "Chicken breast, skinless, boneless, cooked, roasted", grams: 99 },
                { name: "Canola oil", grams: 6 },
                { name: "Nordic Naturals Omega-3 Pet Liquid", grams: 2.1 },
                { name: "Balance IT Carnivore Blend", grams: 2.84 }
            ]
    },
    gus: {
       id: "14940974",
            calories: 262.1,
            ingredients: [
                { name: "Chicken breast, skinless, boneless, cooked, roasted", grams: 92 },
                { name: "Canola oil", grams: 5 },
                { name: "Nordic Naturals Omega-3 Pet Liquid", grams: 1.66 },
                { name: "White long-grain rice, cooked", grams: 40 },
                { name: "Balance IT Carnivore Blend", grams: 3.14 }
            ]
    }
  },
  turkey: {
    annie: {
      id: "14941082",
      calories: 241.6,
      ingredients: [
        { name: "Turkey breast, from whole bird, non-enhanced, meat only, cooked, roasted", grams: 117 },
        { name: "Corn oil, all-purpose salad or cooking", grams: 5 },
        { name: "Nordic Naturals Omega-3 Pet Liquid", grams: 3.4 },
        { name: "Balance IT Carnivore Blend", grams: 3.2 }
      ]
    },
    gus: {
      id: "14941056",
      calories: 261.3,
      ingredients: [
        { name: "Turkey breast, from whole bird, non-enhanced, meat only, cooked, roasted", grams: 128 },
        { name: "Nordic Naturals Omega-3 Pet Liquid", grams: 1.56 },
        { name: "Canola oil", grams: 4 },
        { name: "White long-grain rice, cooked", grams: 20 },
        { name: "Balance IT Carnivore Blend", grams: 3.6 }
      ]
    }
  }
};

const dryFoodCaloriesPerGram = 3.674;

function calculateDryFoodCalories(feedings) {
    return feedings.reduce((total, feeding) => {
        if (!feeding.completed) return total;

        return total + feeding.grams * dryFoodCaloriesPerGram;
    }, 0);
}


/* Recipes for canned Halo cat food. Add other types later */
const cannedRecipes = {
    chicken: { caloriesPerGram: 1.025 },
    salmon: { caloriesPerGram: 1.047 },
    turkey: { caloriesPerGram: 0.985 }
};

const recipeDisclaimers = {
    canned: "Portions are estimated using Balance IT daily calorie targets and may not reflect your pet's actual calorie needs.",
    homemade: "Recipes are sourced from Balance IT using each pet's sex, neuter status, age and weight. Displayed portions may be adjusted to account for dry food consumed. Nutritional balance of the combined diet has not been verified."
};

function displayFeedingDisclaimers() {
    const container = document.getElementById("feedingDisclaimers");

    if (!container) return;

    container.replaceChildren();
    const selectedTypes = new Set(
        pets.filter(isActivePet).map(pet =>
            wetFoodOverrides[pet.id]?.type || wetFoodSelect.value
        )
    );

    const heading = document.createElement("h4");
    heading.textContent = "About these estimates:";
    container.appendChild(heading);

    selectedTypes.forEach(type => {
        const disclaimer = document.createElement("p");
        disclaimer.textContent = recipeDisclaimers[type] || "";
        container.appendChild(disclaimer);
    });
}

function calculateWetFood(pet, remainingCalories, type, flavor) {
    if (type === "canned") {
        const canned = cannedRecipes[flavor];

        if (!canned) return null;

        const recommendedCalories =
            Number.isFinite(pet.dailyCalories) &&
            pet.dailyCalories > 0 &&
            Number.isFinite(remainingCalories)
                ? Math.max(0, remainingCalories)
                : 0;

        return {
            type,
            flavor,
            grams: recommendedCalories / canned.caloriesPerGram,
            calories: recommendedCalories,
            ingredients: []
        };
    }

    if (!Number.isFinite(pet.dailyCalories) || pet.dailyCalories <= 0) {
        return null;
    }

    if (!Number.isFinite(remainingCalories) || remainingCalories <= 0) {
        return null;
    }

    if (type === "homemade") {
        const recipe = recipes[flavor]?.[pet.id];

        if (!recipe) {
            return null;
        }

        const scaleFactor = remainingCalories / recipe.calories;

        const ingredients = recipe.ingredients.map(ingredient => ({
            name: ingredient.name,
            grams: ingredient.grams * scaleFactor
        }));

        return {
            type,
            flavor,
            recipeId: recipe.id,
            grams: ingredients.reduce((sum, ingredient) => sum + ingredient.grams, 0),
            calories: remainingCalories,
            ingredients
        };
    }

    return null;
}

const petFeedingContainer = document.getElementById("petFeedingCards");

const feedingData = {};
const wetFoodOverrides = {};
const wetFoodEaten = {};
const wetFoodRecordedMeal = {};
const wetFeedings = {};

/* Allow for multiple wet feedings */
function createWetFeeding(type, flavor, grams, calories) {
    return {
        id: crypto.randomUUID(),
        time: new Date().toTimeString().slice(0,5),
        type,
        flavor,
        grams,
        calories,
        completed: false,
        manualQuantity: false
    };
}

function calculateWetServingCalories(pet, type, flavor, grams) {
    if (!Number.isFinite(grams) || grams < 0) {
        return 0;
    }

    if (type === "canned") {
        const recipe = cannedRecipes[flavor];

        if (!recipe) return 0;

        return grams * recipe.caloriesPerGram;
    }

    if (type === "homemade") {
        const recipe = recipes[flavor]?.[pet.id];

        /* ne exception when new pet doesn't have predefined homemade recipe */
        if (!recipe) return 0;

        const recipeGrams = recipe.ingredients.reduce(
            (total, ingredient) => total + ingredient.grams,
            0
        );

        if (recipeGrams <= 0) return 0;

        return (grams / recipeGrams) * recipe.calories;
    }

    return 0;
}

pets.forEach(pet => {
    wetFeedings[pet.id] = [];
});

/* Manually unchecking an autofeeder entry overrides automatic completion for that day only */
function getAutomaticFeedingOverrides() {
    const today = new Date().toLocaleDateString("en-CA");

    return JSON.parse(
        localStorage.getItem(`autoFeedingOverrides:${today}`) || "{}"
    );
}

function saveAutomaticFeedingOverride(petId, feedingId, unchecked) {
    const today = new Date().toLocaleDateString("en-CA");
    const key = `autoFeedingOverrides:${today}`;
    const overrides = getAutomaticFeedingOverrides();

    overrides[`${petId}:${feedingId}`] = unchecked;

    localStorage.setItem(key, JSON.stringify(overrides));
}

/* Update automatic feeding */
function updateAutomaticFeedings() {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5);
    const overrides = getAutomaticFeedingOverrides();

    pets.filter(isActivePet).forEach(pet => {
        const feedings = feedingData[pet.id] || [];

        feedings.forEach(feeding => {
            if (
                feeding.method !== "auto" || !feeding.time) {
                    return;
                }
                
                const manuallyUnchecked = overrides[`${pet.id}:${feeding.id}`] === true;
                
                feeding.manuallyUnchecked = manuallyUnchecked;

                if (manuallyUnchecked) {
                    feeding.completed = false;
                } else if (currentTime >= feeding.time) {
                    feeding.completed = true;
                }
        });
    });
}

/* Display the dry food calculator for each pet */
function displayDryFoodCalculator() {
    petFeedingContainer.replaceChildren();

    pets.filter(isActivePet).forEach(pet => {
       if (!feedingData[pet.id]) {
            feedingData[pet.id] = [
              { id: 1, grams: 10, completed: false, method: "auto", time: "04:45" },
              { id: 2, grams: 10, completed: false, method: "manual", time: "10:30" }
          ];
        }

        if (!wetFeedings[pet.id]) {
            wetFeedings[pet.id] = [];
        }

        if (wetFeedings[pet.id].length === 0) {
            const dryCalories = calculateDryFoodCalories(feedingData[pet.id]);
            const remainingCalories = Math.max(0, pet.dailyCalories - dryCalories);

            const override = wetFoodOverrides[pet.id];
            const type = override?.type || wetFoodSelect.value;
            const flavor = override?.flavor || proteinSelect.value;

            const recommended = calculateWetFood(
                pet,
                remainingCalories,
                type,
                flavor
            );

            if (recommended) {
                wetFeedings[pet.id].push(
                    createWetFeeding(
                        type,
                        flavor,
                        recommended.grams,
                        recommended.calories
                    )
                );
            }
        }

        const petCard = document.createElement("article");
        petCard.className = "pet-feeding-card";
        petCard.dataset.petId = pet.id;

        const petHeading = document.createElement("h3");
        petHeading.className = "pet-card-heading";
        petHeading.textContent = getPetDisplayName(pet);
        
        const section = document.createElement("div");
        section.className = "pet-feeding dry-feeding-section";

        const heading = document.createElement("h4");
        heading.textContent = "Dry Food";

        feedingData[pet.id].forEach(feeding => {
          const row = document.createElement("div");
          row.className = "feeding-row";

          const label = document.createElement("span");
          label.className = "feeding-name";
          label.textContent = `Dry Food ${feeding.id}`;

          const gramsInput = document.createElement("input");
          gramsInput.type = "number";
          gramsInput.className = "feeding-grams";
          gramsInput.min = "0";
          gramsInput.step = "0.1";
          gramsInput.value = Number(feeding.grams.toFixed(1));
          gramsInput.setAttribute(
            "aria-label",
            `${getPetDisplayName(pet)} dry food feeding ${feeding.id} grams`
          );

          const unit = document.createElement("span");
          unit.className = "feeding-unit";
          unit.textContent = "g";

         /* auto feeder versus manual feeder selection */
          const methodSelect = document.createElement("select");
          methodSelect.className = "feeding-method";
          [
            { value: "auto", label: "Auto Feeder" },
            { value: "manual", label: "Manual" }
          ].forEach(method => {
            const option = document.createElement("option");
            option.value = method.value;
            option.textContent = method.label;
            methodSelect.appendChild(option);
          });
          methodSelect.value = feeding.method ?? "manual";

          methodSelect.setAttribute(
            "aria-label",
            `${getPetDisplayName(pet)} dry food feeding ${feeding.id} method`
          );

          methodSelect.addEventListener("change", () => {
            feeding.method = methodSelect.value;
          });

          const timeInput = document.createElement("input");
          timeInput.type = "time";
          timeInput.className = "feeding-time";
          timeInput.value = feeding.time ?? "10:30";

          timeInput.setAttribute(
            "aria-label",
            `${getPetDisplayName(pet)} dry food feeding ${feeding.id} time`
          );

          timeInput.addEventListener("change", () => {
            feeding.time = timeInput.value;
          });

          const removeButton = document.createElement("button");
          removeButton.type = "button";
          removeButton.textContent = "×";
          removeButton.className = "remove-feeding";
          removeButton.setAttribute(
            "aria-label",
            `Remove ${getPetDisplayName(pet)} dry food feeding ${feeding.id}`
          );

          const completionLabel = document.createElement("label");
          completionLabel.className = "feeding-complete";
          const checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          checkbox.checked = feeding.completed;
          checkbox.setAttribute(
            "aria-label",
            `Mark ${getPetDisplayName(pet)} dry food feeding ${feeding.id} as eaten`
          );
          completionLabel.appendChild(checkbox);

          /* Update feeding grams and recalculate when input changes */
          gramsInput.addEventListener("input", () => {
            feeding.grams = gramsInput.value.trim() === ""
            ? NaN
            : Number(gramsInput.value);

            if (Number.isFinite(feeding.grams) && feeding.grams >= 0) {
                calculate();
            }
          });

          /* Complete a feeding button */
          checkbox.addEventListener("change", () => {
            if (feeding.completed && !checkbox.checked) {
                const confirmed = confirm(
                    `Unmark ${getPetDisplayName(pet)}'s dry food feeding ${feeding.id} as eaten?`
                );
                if (!confirmed) {
                    checkbox.checked = true;
                    return;
                }
            }
            feeding.completed = checkbox.checked;

            if (feeding.method === "auto") {
                feeding.manuallyUnchecked = !checkbox.checked;

                saveAutomaticFeedingOverride(
                    pet.id,
                    feeding.id,
                    !checkbox.checked
                );
            }
            calculate();
          });
          
          /* Remove a feeding button */
          removeButton.addEventListener("click", () => {

            if (feeding.completed) {
                const confirmed = confirm(
                    `Remove ${getPetDisplayName(pet)}'s completed dry-food feeding ${feeding.id}? This will remove its recorded quantity and eaten status.`
                );
                if (!confirmed) {
                    return;
                }
            }
            feedingData[pet.id] = feedingData[pet.id].filter(
            item => item.id !== feeding.id
          );

          displayDryFoodCalculator();
    });
          
          row.append(
            label,
            gramsInput,
            unit,
            methodSelect,
            timeInput,
            removeButton,
            completionLabel
          );
          section.appendChild(row);
    });

    // Allow the user to add a new feeding
    const addButton = document.createElement("button");
      addButton.type = "button";
      addButton.textContent = "+ Add dry food feeding";

      addButton.addEventListener("click", () => {
          const feedings = feedingData[pet.id];

          const nextId = Math.max(
              0,
              ...feedings.map(feeding => feeding.id)
          ) + 1;

          feedings.push({
              id: nextId,
              grams: 10,
              completed: false,
              method: "manual",
              time: new Date().toTimeString().slice(0,5)
          });

          displayDryFoodCalculator();
      });

        section.appendChild(addButton);

        const result = document.createElement("div");
        result.className = "calorie-summary";
        const dinnerResult = document.createElement("p");
        const recipeIngredients = document.createElement("ul");

        const cannedQuantityLabel = document.createElement("label");
        cannedQuantityLabel.textContent = "Canned food quantity (g): ";
        cannedQuantityLabel.hidden = true;

        const cannedQuantityInput = document.createElement("input");
        cannedQuantityInput.type = "number";
        cannedQuantityInput.min = "0";
        cannedQuantityInput.step = "0.1";
        cannedQuantityInput.className = "wet-feeding-grams";

        cannedQuantityLabel.appendChild(cannedQuantityInput);

        const resetCannedQuantityButton = document.createElement("button");
        resetCannedQuantityButton.type = "button";
        resetCannedQuantityButton.textContent = "Reset to recommended";

        resetCannedQuantityButton.addEventListener("click", () => {
            const feeding = wetFeedings[pet.id]?.[0];

            if (!feeding || feeding.type !== "canned" || feeding.completed) {
                return;
            }

            feeding.manualQuantity = false;
            calculate();
        });

        cannedQuantityLabel.appendChild(resetCannedQuantityButton);

        cannedQuantityInput.addEventListener("change", () => {
            const feeding = wetFeedings[pet.id]?.[0];

            if (!feeding || feeding.type !== "canned") return;

            const grams = Number(cannedQuantityInput.value);

            if (
                cannedQuantityInput.value.trim() === "" ||
                !Number.isFinite(grams) ||
                grams < 0
            ) {
                alert("Enter a valid canned food quantity.");
                cannedQuantityInput.value = feeding.grams.toFixed(1);
                return;
            }

            feeding.manualQuantity = true;
            feeding.grams = grams;

            feeding.calories = calculateWetServingCalories(
                pet,
                feeding.type,
                feeding.flavor,
                grams
            );
            calculate();
        });

        dinnerResult.className = 'calculated-total';

        function calculate() {

            const dryCalories = calculateDryFoodCalories(feedingData[pet.id]);
            const remainingCalories = Math.max(0, pet.dailyCalories - dryCalories);

            /* Initialize the primary wet feeding if one does not exist */
            if (wetFeedings[pet.id].length === 0) {
                const selectedType = wetFoodOverrides[pet.id]?.type || wetFoodSelect.value;
                const selectedFlavor = wetFoodOverrides[pet.id]?.flavor || proteinSelect.value;

                const recommended = calculateWetFood(
                    pet,
                    remainingCalories,
                    selectedType,
                    selectedFlavor
                );

                if (recommended) {
                    wetFeedings[pet.id].push(
                        createWetFeeding(
                            selectedType,
                            selectedFlavor,
                            recommended.grams,
                            recommended.calories
                        )
                    );
                }
            }
            const firstWetFeeding = wetFeedings[pet.id]?.[0];

            if (firstWetFeeding && !firstWetFeeding.completed) {

                const override = wetFoodOverrides[pet.id];
                const type = override?.type || wetFoodSelect.value;
                const flavor = override?.flavor || proteinSelect.value;
                
                const selectionChanged = 
                    firstWetFeeding.type !== type || 
                    firstWetFeeding.flavor !== flavor;

                if (selectionChanged) {
                    firstWetFeeding.manualQuantity = false;
                }
                
                const recommended = calculateWetFood(
                    pet,
                    remainingCalories,
                    type,
                    flavor
                );

                firstWetFeeding.type = type;
                firstWetFeeding.flavor = flavor;

                if (type === "canned" && firstWetFeeding.manualQuantity) {
                    firstWetFeeding.calories = calculateWetServingCalories(
                        pet,
                        type,
                        flavor,
                        firstWetFeeding.grams
                    );
                } else if (recommended) {
                    firstWetFeeding.grams = recommended.grams;
                    firstWetFeeding.calories = recommended.calories;
                }
            }

            cannedQuantityLabel.hidden = firstWetFeeding?.type !== "canned";

            if (firstWetFeeding?.type === "canned") {
                cannedQuantityInput.value = firstWetFeeding.grams.toFixed(1);
            }

            resetCannedQuantityButton.hidden =
                firstWetFeeding?.type !== "canned" ||
                !firstWetFeeding.manualQuantity ||
                firstWetFeeding.completed;

            const consumedWetCalories = (wetFeedings[pet.id] || []).reduce(
                 (total, feeding) => {
                    if (!feeding.completed) return total;

                    return total + feeding.calories;
                 }, 
                 0 
                );
            const totalConsumedCalories = dryCalories + consumedWetCalories;          
            
            /* Calculate how many calories pet has consumed over daily target */
            const hasCalorieTarget = Number.isFinite(pet.dailyCalories) && pet.dailyCalories > 0;

            const excessCalories = hasCalorieTarget
                ? Math.max(0, totalConsumedCalories - pet.dailyCalories)
                : 0;

            const progressBarWidth = pet.dailyCalories > 0
            ? Math.min(100, (totalConsumedCalories / pet.dailyCalories) * 100)
            : 0;

            const actualProgress = pet.dailyCalories > 0
                ? (totalConsumedCalories / pet.dailyCalories) * 100
                : 0;

                result.innerHTML = `
                    <div class="calorie-stats">

                        <div class="calorie-stat calorie-stat-dry">
                            <span>Dry food</span>
                            <strong>${dryCalories.toFixed(1)}</strong>
                            <small>kcal</small>
                        </div>

                        <div class="calorie-stat calorie-stat-wet">
                            <span>Wet food</span>
                            <strong>${consumedWetCalories.toFixed(1)}</strong>
                            <small>kcal</small>
                        </div>

                         <div class="calorie-stat ${
                                excessCalories > 0.05
                                    ? 'calorie-target-over'
                                    : actualProgress >= 100
                                        ? 'calorie-target-reached'
                                        : 'calorie-target-default'
                            }">
                            <span>Daily Target</span>
                            <strong>${hasCalorieTarget ? pet.dailyCalories.toFixed(1): "Not set"}</strong>
                            <small>kcal</small>
                        </div>
                    </div>
                    ${hasCalorieTarget ? `
                        <div class="calorie-progress ${excessCalories > 0.05 ? 'is-over' : actualProgress >= 100 ? 'is-complete' : ''}"
                            role="progressbar"
                            aria-label="${getPetDisplayName(pet)} total calorie consumption"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            aria-valuenow="${Math.min(100, actualProgress).toFixed(0)}">

                            <div class="calorie-progress-dry"
                                style="width: ${pet.dailyCalories > 0
                                    ? Math.min(100, dryCalories / pet.dailyCalories * 100)
                                    : 0}%">
                            </div>

                            <div class="calorie-progress-wet"
                                style="width: ${pet.dailyCalories > 0
                                    ? Math.min(
                                        100 - Math.min(100, dryCalories / pet.dailyCalories * 100),
                                        consumedWetCalories / pet.dailyCalories * 100
                                    )
                                    : 0}%">
                            </div>
                        </div>
                    ` : `<p class="calorie-target-not-set">Set a daily calorie target in Settings.</p>`}

                    <p class="calorie-total">
                        ${hasCalorieTarget
                            ? ` ${totalConsumedCalories.toFixed(1)} / 
                                ${pet.dailyCalories.toFixed(1)} kcal consumed
                                (${actualProgress.toFixed(1)}%)`
                            : `${totalConsumedCalories.toFixed(1)} kcal consumed (daily target not configured)`
                        }
                    </p>

                    ${excessCalories > 0.05
                        ? `<p class="calorie-overage">
                            ${excessCalories.toFixed(1)} kcal over daily target </p>`
                        : ''
                    }
                `;
                
                const override = wetFoodOverrides[pet.id];
                const selectedProtein = override
                    ? override.flavor
                    : proteinSelect.value;
                const selectWetFoodType = override
                    ? override.type
                    : wetFoodSelect.value;

                /* Preserve recorded meal in saved data even when eaten checkbox is unchecked */
                const completedFirstFeeding = wetFeedings[pet.id]?.[0];

                const wetFood = completedFirstFeeding?.type === "canned" 
                    ? {
                        type: completedFirstFeeding.type,
                        flavor: completedFirstFeeding.flavor,
                        grams: completedFirstFeeding.grams,
                        calories: completedFirstFeeding.calories,
                        ingredients: []
                    }
                    : completedFirstFeeding?.completed
                       ? (
                        wetFoodRecordedMeal[pet.id] || 
                        calculateWetFood(
                            pet,
                            completedFirstFeeding.calories,
                            completedFirstFeeding.type,
                            completedFirstFeeding.flavor
                        )
                    )
                    : calculateWetFood(
                        pet,
                        remainingCalories,
                        selectWetFoodType,
                        selectedProtein
                    );
                
                    recipeIngredients.replaceChildren();
                    dinnerResult.replaceChildren();

                    if (wetFood) {
                        wetFood.ingredients.forEach(ingredient => {
                            const item = document.createElement("li");

                            const name = document.createElement("span");
                            name.textContent = ingredient.name;

                            const amount = document.createElement("span");
                            amount.textContent = `${ingredient.grams.toFixed(2)} g`;

                            item.append(name, amount);
                            recipeIngredients.appendChild(item);
                        });

                    const totalLabel = document.createElement("span");
                    totalLabel.textContent = "Total meal weight";

                    const totalAmount = document.createElement("span");
                    totalAmount.textContent = wetFood.type === "canned"
                        ? `${wetFood.grams.toFixed(1)} g (${wetFood.calories.toFixed(1)} kcal)`
                        : `${wetFood.grams.toFixed(1)} g`;

                    dinnerResult.append(totalLabel, totalAmount);
                } else {
                    const hasCalorieTarget = Number.isFinite(pet.dailyCalories) && pet.dailyCalories > 0;

                    if (!hasCalorieTarget) {
                        dinnerResult.textContent =
                            "Set a daily calorie target in Settings to calculate meals.";
                    } else if (remainingCalories <= 0) {
                        dinnerResult.textContent =
                            "No additional calories remaining for dinner.";
                    } else if (selectWetFoodType === "homemade") {
                        dinnerResult.textContent =
                            `No homemade recipe configured for ${getPetDisplayName(pet)}.`;
                    } else {
                        dinnerResult.textContent =
                            "No valid meal calculation available.";
                    }
                }
        }

        section.prepend(heading);

        const wetFoodSection = document.createElement("div");
        wetFoodSection.className = "pet-feeding wet-feeding-section";

        const overrideLabel = document.createElement("label");
        overrideLabel.textContent = "Wet food selection";

        const overrideSelect = document.createElement("select");

        overrideSelect.innerHTML = `
        <option value="shared">Use shared selection</option>
        <option value="homemade">Homemade (Balance.IT)</option>
        <option value="canned">Canned</option>`;

        overrideSelect.value = wetFoodOverrides[pet.id]?.type || "shared";

        const flavorLabel = document.createElement("label");
        flavorLabel.textContent = " Protein/flavor: ";

        const flavorSelect = document.createElement("select");
        function updateOverrideFlavors() {
          const overrideType = overrideSelect.value;

          flavorSelect.replaceChildren();

          if (overrideType === "shared") {
              flavorLabel.hidden = true;
              flavorSelect.hidden = true;
              return;
          }

          flavorLabel.hidden = false;
          flavorSelect.hidden = false;

          const flavors = overrideType === "canned"
              ? ["chicken", "salmon", "turkey"]
              : ["chicken", "turkey"];

          flavors.forEach(flavor => {
              const option = document.createElement("option");
              option.value = flavor;
              option.textContent =
                  flavor.charAt(0).toUpperCase() + flavor.slice(1);

              flavorSelect.appendChild(option);
          });

          const savedFlavor = wetFoodOverrides[pet.id]?.flavor;

          if (savedFlavor && flavors.includes(savedFlavor)) {
              flavorSelect.value = savedFlavor;
          }
      }

      overrideSelect.addEventListener("change", () => {
          if (overrideSelect.value === "shared") {
              delete wetFoodOverrides[pet.id];
          } else {
              wetFoodOverrides[pet.id] = {
                  type: overrideSelect.value,
                  flavor: "chicken"
              };
          }

          updateOverrideFlavors();
          calculate();
          displayFeedingDisclaimers();
      });

      flavorSelect.addEventListener("change", () => {
          wetFoodOverrides[pet.id].flavor = flavorSelect.value;
          calculate();
      });

      updateOverrideFlavors();

        const wetFoodHeading = document.createElement("h4");
        wetFoodHeading.textContent = "Wet Food";

        overrideLabel.appendChild(overrideSelect);
        flavorLabel.appendChild(flavorSelect);

        const wetFoodCheckboxLabel = document.createElement("label");

        const wetFoodCheckbox = document.createElement("input");
        wetFoodCheckbox.type = "checkbox";
        wetFoodCheckbox.checked = false;
        wetFoodCheckbox.checked = wetFeedings[pet.id][0]?.completed ?? false;

        wetFoodCheckbox.addEventListener("change", () => {
             const firstFeeding = wetFeedings[pet.id][0];

            if (!firstFeeding) {
                console.error("Feeding 1 record is missing:", pet.id);
                wetFoodCheckbox.checked = false;
                return;
            }

            firstFeeding.completed = wetFoodCheckbox.checked;
            wetFoodEaten[pet.id] = wetFoodCheckbox.checked;

            if (firstFeeding.type === "canned" && firstFeeding.completed) {
                firstFeeding.manualQuantity = true;
            }
            
            calculate();
        });

        wetFoodCheckboxLabel.append(
            wetFoodCheckbox,
            " Wet food eaten"
        );

        function createWetFeedingRow(feeding) {
            const row = document.createElement("div");
            row.className = "wet-feeding-row";
            const feedingNumber = wetFeedings[pet.id].findIndex(
                item => item.id === feeding.id
            ) + 1;

            const feedingLabel = document.createElement("span");
            feedingLabel.textContent = `Wet Feeding ${feedingNumber}`;
            feedingLabel.className = "wet-feeding-heading-label";

            const gramsInput = document.createElement("input");
            gramsInput.type = "number";
            gramsInput.min = "0";
            gramsInput.step = "0.1";
            gramsInput.value = Number(feeding.grams.toFixed(1));
            gramsInput.className = "wet-feeding-grams";
            gramsInput.setAttribute(
                "aria-label",
                `${getPetDisplayName(pet)} wet feeding grams`
            );

            const gramsUnit = document.createElement("span");
            gramsUnit.className = "wet-feeding-unit";
            gramsUnit.textContent = "(g)";

            const caloriesLabel = document.createElement("span");
            caloriesLabel.className = "wet-feeding-calories";
            caloriesLabel.textContent = `${feeding.calories.toFixed(1)} kcal`;

            const timeInput = document.createElement("input");
            timeInput.type = "time";
            timeInput.value = feeding.time || "";
            timeInput.className = "wet-feeding-time";
            timeInput.setAttribute(
                "aria-label",
                `${getPetDisplayName(pet)} wet feeding time`
            );

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = feeding.completed;

            const isFirstFeeding = wetFeedings[pet.id][0]?.id === feeding.id;

            if (isFirstFeeding) {
                checkbox.hidden = true;
            }

            checkbox.setAttribute(
                "aria-label",
                `${getPetDisplayName(pet)} wet feeding completed`
            );

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.textContent = "×";
            removeButton.className = "remove-feeding wet-feeding-remove";
            removeButton.setAttribute(
                "aria-label",
                `Remove ${getPetDisplayName(pet)} wet feeding`
            );

            gramsInput.addEventListener("change", () => {
                const grams = Number(gramsInput.value);

                if (!Number.isFinite(grams) || grams < 0 ||
                    gramsInput.value.trim() === "") {
                    alert("Enter a valid wet food quantity.");
                    gramsInput.value = feeding.grams;
                    return;
                }

                feeding.grams = grams;
                feeding.calories = calculateWetServingCalories(
                    pet,
                    feeding.type,
                    feeding.flavor,
                    grams
                );

                caloriesLabel.textContent = `${feeding.calories.toFixed(1)} kcal`;

                calculate();
            });

            timeInput.addEventListener("change", () => {
                feeding.time = timeInput.value;
            });

            checkbox.addEventListener("change", () => {
                feeding.completed = checkbox.checked;
                calculate();
            });

            removeButton.addEventListener("click", () => {
                const confirmed = confirm(
                    `Remove this wet feeding for ${getPetDisplayName(pet)}?`
                );

                if (!confirmed) return;

                wetFeedings[pet.id] = wetFeedings[pet.id].filter(
                    item => item.id !== feeding.id
                );

                renderWetFeedingRows();
                calculate();
            });

            row.append(
                feedingLabel,
                gramsInput,
                gramsUnit,
                caloriesLabel,
                timeInput,
                checkbox,
                removeButton
            );

            return row;
        }

        const wetFeedingList = document.createElement("div");
        wetFeedingList.className = "wet-feeding-list";

        function renderWetFeedingRows() {
            wetFeedingList.replaceChildren();

            wetFeedings[pet.id].slice(1).forEach(feeding => {
                wetFeedingList.appendChild(
                    createWetFeedingRow(feeding)
                );
            });
        }

        const addWetFeedingButton = document.createElement("button");
        addWetFeedingButton.type = "button";
        addWetFeedingButton.className = "add-wet-feeding";
        addWetFeedingButton.textContent = "+ Add feeding";

        addWetFeedingButton.addEventListener("click", () => {
            const dryCalories = calculateDryFoodCalories(
                feedingData[pet.id]
            );

            const allocatedWetCalories = wetFeedings[pet.id].reduce(
                (total, feeding) =>
                    total + feeding.calories,
                0
            );

            const remainingCalories = Math.max(
                0,
                pet.dailyCalories - dryCalories - allocatedWetCalories
            );

            const override = wetFoodOverrides[pet.id];
            const type = override?.type || wetFoodSelect.value;
            const flavor = override?.flavor || proteinSelect.value;
            const recommended = calculateWetFood(
                pet,
                remainingCalories,
                type,
                flavor
            );

            if (!recommended) return;

            wetFeedings[pet.id].push(
                createWetFeeding(
                    type,
                    flavor,
                    recommended.grams,
                    recommended.calories
                )
            );

            renderWetFeedingRows();
        });

        renderWetFeedingRows();

        const recipeBox = document.createElement("div");
        recipeBox.className = "recipe-box";

        const recipeDisclaimer = document.createElement("p");
        recipeDisclaimer.className = "recipe-disclaimer";

        recipeBox.append(recipeIngredients, cannedQuantityLabel, dinnerResult);

        const recipeRow = document.createElement("div");
        recipeRow.className = "recipe-row";

        wetFoodCheckbox.setAttribute(
            "aria-label",
            `Mark ${getPetDisplayName(pet)}'s wet food as eaten`
        );

        wetFoodCheckboxLabel.replaceChildren(wetFoodCheckbox);
        recipeRow.append(recipeBox, wetFoodCheckboxLabel);

        wetFoodSection.append(
            wetFoodHeading, 
            overrideLabel, 
            flavorLabel, 
            recipeRow,
            wetFeedingList,
            addWetFeedingButton
        );

        petCard.append(petHeading, result, section, wetFoodSection);

        petFeedingContainer.appendChild(petCard);
        
        calculate();
    });
    displayFeedingDisclaimers();
}

proteinSelect.addEventListener("change", displayDryFoodCalculator);
wetFoodSelect.addEventListener("change", displayDryFoodCalculator);

/* Save the date, each pet's calorie target, dry food feedings and completion status, dry food calories, and selected wet food type and flavor */
function validateFeedings() {
    const errors = [];

    pets.filter(isActivePet).forEach(pet => {
        const feedings = feedingData[pet.id] || [];

        feedings.forEach(feeding => {
            if (
                !Number.isFinite(feeding.grams) ||
                feeding.grams < 0
            ) {
                errors.push(
                    `${getPetDisplayName(pet)}: Feeding ${feeding.id} must have a valid, non-negative quantity.`
                );
            }
        });
    });
    return errors;
}

const saveFeedingsButton = document.getElementById("saveFeedings");

saveFeedingsButton.addEventListener("click", () => {
    const errors = validateFeedings();

    if (errors.length > 0) {
        alert("Cannot save feedings:\n\n" + errors.join("\n")
        );
        return;
    }
    const today = new Date().toLocaleDateString("en-CA");

    const dailyRecord = {
        date: today,
        sharedWetFoodType: wetFoodSelect.value,
        sharedWetFoodFlavor: proteinSelect.value,
        pets: pets.filter(isActivePet).map(pet => {
            const dryFeedings = feedingData[pet.id].map(feeding => ({
                id: feeding.id,
                grams: feeding.grams,
                completed: feeding.completed,
                method: feeding.method ?? "manual",
                time: feeding.time ?? null
            }));

            const dryCalories = calculateDryFoodCalories(dryFeedings);

            const savedWetFeedings = wetFeedings[pet.id].map(feeding => ({
                id: feeding.id,
                time: feeding.time,
                type: feeding.type,
                flavor: feeding.flavor,
                grams: feeding.grams,
                calories: feeding.calories,
                completed: feeding.completed,
                manualQuantity: feeding.manualQuantity ?? false
            }));

            const consumedWetCalories = savedWetFeedings.reduce(
                (total, feeding) => {
                    return total + (feeding.completed ? feeding.calories : 0);
                },
                0
            );
            const override = wetFoodOverrides[pet.id];

            const wetFoodType = override?.type || wetFoodSelect.value;
            const wetFoodFlavor = override?.flavor || proteinSelect.value;

            const remainingCalories = Math.max(
                0,
                pet.dailyCalories - dryCalories
            );

            const firstWetFeeding = savedWetFeedings[0];

            const wetFood = firstWetFeeding?.type === "canned"
                ? {
                    type: firstWetFeeding.type,
                    flavor: firstWetFeeding.flavor,
                    grams: firstWetFeeding.grams,
                    calories: firstWetFeeding.calories,
                    ingredients: []
                }
                : wetFoodEaten[pet.id] && wetFoodRecordedMeal[pet.id]
                    ? wetFoodRecordedMeal[pet.id]
                    : calculateWetFood(
                        pet,
                        remainingCalories,
                        wetFoodType,
                        wetFoodFlavor
                    );

            const hasEatenWetFood = firstWetFeeding?.completed ?? false;

            const totalCaloriesConsumed = dryCalories + consumedWetCalories;

            return {
                id: pet.id,
                name: pet.name,
                species: pet.species,
                dailyCalories: pet.dailyCalories,
                dryFoodProduct: "Blue Buffalo Wilderness Indoor Chicken",
                dryFoodCaloriesPerGram,
                dryFeedings: dryFeedings.map(feeding => ({
                    ...feeding,
                    calories: feeding.grams * dryFoodCaloriesPerGram
                })),
                dryCalories,
                wetFeedings: savedWetFeedings,
                usesSharedWetFood: !override,
                wetFoodType: wetFood?.type ?? wetFoodType,
                wetFoodFlavor: wetFood?.flavor ?? wetFoodFlavor,
                wetFood,

                /* wetFoodCompleted is name used in saved data format, while wetFoodEaten is used by JS code */
                wetFoodCompleted: hasEatenWetFood,
                totalCaloriesConsumed
            };
        })
    };

    const history = JSON.parse(
        localStorage.getItem("feedingHistory") || "[]"
    );

    const existingIndex = history.findIndex(
        record => record.date === today
    );

    if (existingIndex >= 0) {
        const confirmed = confirm("A feeding record already exists for today. Replace it with the current feeding information?"
        );
        if (!confirmed) {
            return;
        }

        const previousRecord = history[existingIndex];

        const inactiveRecords = (previousRecord.pets || []).filter(
            savedPet => !pets.some(
                pet => pet.id === savedPet.id && isActivePet(pet)
            )
        );

        dailyRecord.pets = [
            ...inactiveRecords,
            ...dailyRecord.pets
        ];

        history[existingIndex] = dailyRecord;

    } else {
        history.push(dailyRecord);
    }

    const petsWithNoFeedings = pets.filter(pet => {
        if (!isActivePet(pet)) return false;

        const hasDryFood = (feedingData[pet.id] || []).some(
            feeding => feeding.completed && feeding.grams > 0
        );

        const hasWetFood = (wetFeedings[pet.id] || []).some(
            feeding => feeding.completed && feeding.grams > 0
        );

        return !hasDryFood && !hasWetFood;
    });

    if (petsWithNoFeedings.length > 0) {
        const petNames = petsWithNoFeedings
            .map(pet => getPetDisplayName(pet))
            .join(", ");

        const confirmed = confirm(
            `${petNames} have no completed feeding recorded. Save anyway?`
        );

        if (!confirmed) {
            return;
        }
    }

    localStorage.setItem("feedingHistory", JSON.stringify(history));
    displayFeedingHistory();
    saveFeedingsButton.textContent = "Feedings Saved";
    alert("Today's feeding record was saved successfully.");
});

/* Settings: add a pet */

const petForm = document.getElementById("pet-form");
const previousVetsList = document.getElementById("previous-vets-list");
const addPreviousVetButton = document.getElementById("add-previous-vet");
const petList = document.getElementById("pet-list");
const addPetButton = document.getElementById("add-pet-button");
const cancelPetButton = document.getElementById("cancel-pet-button");

let editingPetId = null;

const petAvatarSelect = document.getElementById("pet-avatar");
const petPhotoField = document.getElementById("pet-photo-field");
const petPhotoInput = document.getElementById("pet-photo");

function updatePetPhotoField() {
    petPhotoField.hidden = petAvatarSelect.value !== "photo";
}

petAvatarSelect.addEventListener("change", updatePetPhotoField);

function resizePetPhoto(file) {
    return new Promise((resolve, reject) => {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            reject(new Error("Choose a JPG, PNG, or WebP image."));
            return;
        }

        const image = new Image();
        const url = URL.createObjectURL(file);

        image.onload = () => {
            URL.revokeObjectURL(url);

            const canvas = document.createElement("canvas");
            canvas.width = 160;
            canvas.height = 160;

            const context = canvas.getContext("2d");

            if (!context) {
                reject(new Error("Unable to process image."));
                return;
            }

            const size = Math.min(image.width, image.height);

            context.drawImage(
                image,
                (image.width - size) / 2,
                (image.height - size) / 2,
                size,
                size,
                0,
                0,
                160,
                160
            );

            resolve(canvas.toDataURL("image/jpeg", 0.8));
        };

        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Unable to read photo."));
        };

        image.src = url;
    });
}

addPetButton.addEventListener("click", () => {
    editingPetId = null;
    petForm.reset();
    previousVetsList.replaceChildren();

    petPhotoInput.value = "";
    updatePetPhotoField();
    updateMicrochipFields();

    document.getElementById("pet-form-title").textContent = "Add Pet";
    petForm.hidden = false;
});

cancelPetButton.addEventListener("click", () => {
    editingPetId = null; 
    petForm.reset();
    previousVetsList.replaceChildren();

    petPhotoInput.value = "";
    updatePetPhotoField();
    updateMicrochipFields();

    petForm.hidden = true;
});

const microchippedSelect = document.getElementById("pet-microchipped");
const microchipDetails = document.getElementById("pet-microchip-details");

function updateMicrochipFields() {
    microchipDetails.hidden = microchippedSelect.value !== "yes";
}

microchippedSelect.addEventListener("change", updateMicrochipFields);
updateMicrochipFields();

petForm.addEventListener("submit", async event => {
    event.preventDefault();

    const name = document.getElementById("pet-name").value.trim();
    const nickname = document.getElementById("pet-nickname").value.trim();
    const trackingStatus = document.getElementById("pet-tracking-status").value;
    const species = document.getElementById("pet-species").value;
    const birthdate = document.getElementById("pet-birthdate").value;
    const sex = document.getElementById("pet-sex").value;

    const dailyCaloriesInput = document.getElementById("pet-daily-calories").value;

    const dailyCalories = dailyCaloriesInput === ""
        ? 0
        : Number(dailyCaloriesInput);

    const sterilizationStatus = document.getElementById("pet-sterilization").value;
    const breed = document.getElementById("pet-breed").value.trim();
    const coloring = document.getElementById("pet-coloring").value.trim();

    const appearance = {
        avatar: document.getElementById("pet-avatar").value,
        color: document.getElementById("pet-color").value
    };

    const microchip = {
        isMicrochipped: microchippedSelect.value === "yes",
        number: document.getElementById("pet-microchip-number").value.trim(),
        registrationCompany: document.getElementById("pet-microchip-company").value.trim()
    };

    const medical = {
        allergies: document.getElementById("pet-allergies").value.trim(),
        conditions: document.getElementById("pet-conditions").value.trim(),
        medications: document.getElementById("pet-medications").value.trim(),
        dietaryRestrictions: document.getElementById("pet-dietary-restrictions").value.trim(),
        notes: document.getElementById("pet-medical-notes").value.trim()
    };

    const existingPet = pets.find(pet => pet.id === editingPetId);

    const previousVets = Array.from(
        previousVetsList.querySelectorAll(".previous-vet-entry")
    ).map(entry => ({
        id: entry.dataset.id || crypto.randomUUID(),
        clinic: entry.querySelector(".previous-vet-clinic").value.trim(),
        veterinarian: entry.querySelector(".previous-vet-name").value.trim(),
        phone: entry.querySelector(".previous-vet-phone").value.trim(),
        startDate: entry.querySelector(".previous-vet-start").value,
        endDate: entry.querySelector(".previous-vet-end").value,
        notes: entry.querySelector(".previous-vet-notes").value.trim()
    }));

    const veterinary = {
        clinic: document.getElementById("pet-vet-clinic").value.trim(),
        veterinarian: document.getElementById("pet-vet-name").value.trim(),
        phone: document.getElementById("pet-vet-phone").value.trim(),
        lastVisit: document.getElementById("pet-vet-last-visit").value,
        nextAppointment: document.getElementById("pet-vet-next-appointment").value,
        previousVets
    };

    // Preserve any previously uploaded photo
    appearance.photo = existingPet?.appearance?.photo ?? null;

    if (appearance.avatar === "photo") {
        if (petPhotoInput.files.length > 0) {
            try {
                appearance.photo = await resizePetPhoto(petPhotoInput.files[0]);
            } catch (error) {
                alert(error.message);
                return;
            }
        }

        if (!appearance.photo) {
            alert("Please choose a photo for this pet.");
            return;
        }
    }

    if (!name) {
        alert("Please enter a pet name.");
        return;
    }

    // Prepare the updated pet list without modifying the original
    const updatedPets = pets.map(pet => ({
        ...pet,
        appearance: pet.appearance ? { ...pet.appearance } : undefined
    }));

    let newPet = null;

    if (editingPetId !== null) {
        const pet = updatedPets.find(pet => pet.id === editingPetId);

        if (!pet) {
            alert("Pet not found.");
            return;
        }

        pet.name = name;
        pet.nickname = nickname;
        pet.trackingStatus = trackingStatus;
        pet.species = species;
        pet.birthdate = birthdate;
        pet.dailyCalories = dailyCalories;
        pet.sex = sex;
        pet.sterilizationStatus = sterilizationStatus;
        pet.breed = breed;
        pet.coloring = coloring;
        pet.appearance = appearance;
        pet.microchip = microchip;
        pet.medical = medical;
        pet.veterinary = veterinary;

    } else {
        newPet = {
            id: crypto.randomUUID(),
            name,
            nickname,
            trackingStatus,
            species,
            birthdate,
            sex,
            sterilizationStatus,
            breed,
            coloring,
            dailyCalories,
            appearance,
            microchip,
            medical,
            veterinary
        };

        updatedPets.push(newPet);
    }

    const displayNameError = validatePetDisplayNames(updatedPets);

    if (displayNameError) {
        alert(displayNameError);
        return;
    }

    // Save to browser storage before changing application state
    try {
        localStorage.setItem(
            PETS_STORAGE_KEY,
            JSON.stringify(updatedPets)
        ); 
        // throw new Error("Simulated storage failure.");
    } catch (error) {
        console.error("Unable to save pet profile:", error);
        alert("Unable to save pet profile. Browser storage may be full.");
        return;
    }

    // Only update application state after storage succeeds
    pets = updatedPets;

    if (newPet) {
        wetFeedings[newPet.id] = [];
    }

    editingPetId = null;
    petForm.reset();
    petPhotoInput.value = "";
    updatePetPhotoField();
    petForm.hidden = true;

    displayPetList();
    refreshPetViews();
});

function addPreviousVetEntry(vet = {}) {
    const entry = document.createElement("div");
    entry.className = "previous-vet-entry";
    entry.dataset.id = vet.id || crypto.randomUUID();

    entry.innerHTML = `
        <label>Clinic
            <input type="text" class="previous-vet-clinic">
        </label>
        <label>Veterinarian
            <input type="text" class="previous-vet-name">
        </label>
        <label>Phone
            <input type="tel" class="previous-vet-phone">
        </label>
        <label>Start Date
            <input type="date" class="previous-vet-start">
        </label>
        <label>End Date
            <input type="date" class="previous-vet-end">
        </label>
        <label>Notes
            <textarea class="previous-vet-notes"></textarea>
        </label>
        <button type="button" class="remove-previous-vet">
            Remove
        </button>
    `;

    entry.querySelector(".previous-vet-clinic").value = vet.clinic ?? "";
    entry.querySelector(".previous-vet-name").value = vet.veterinarian ?? "";
    entry.querySelector(".previous-vet-phone").value = vet.phone ?? "";
    entry.querySelector(".previous-vet-start").value = vet.startDate ?? "";
    entry.querySelector(".previous-vet-end").value = vet.endDate ?? "";
    entry.querySelector(".previous-vet-notes").value = vet.notes ?? "";

    entry.querySelector(".remove-previous-vet").addEventListener("click", () => {
        entry.remove();
    });

    previousVetsList.appendChild(entry);
}

addPreviousVetButton.addEventListener("click", () => {
    addPreviousVetEntry();
});

function removePet(petId) {
    const pet = pets.find(pet => pet.id === petId);

    if (!pet) {
        alert("Pet not found.");
        return;
    }

    if (!isActivePet(pet)) {
        return;
    }

    const confirmed = confirm(
        `Stop actively tracking ${getPetDisplayName(pet)}? ` +
        "Their profile and saved feeding history will be preserved."
    );

    if (!confirmed) return;

    const updatedPets = pets.map(existingPet =>
        existingPet.id === petId
            ? { ...existingPet, trackingStatus: "inactive" }
            : existingPet
    );

    try {
        localStorage.setItem(
            PETS_STORAGE_KEY,
            JSON.stringify(updatedPets)
        );
    } catch (error) {
        console.error("Unable to update pet tracking status:", error);
        alert("Unable to save the change.");
        return;
    }

    pets = updatedPets;

    // Clear today's in-memory tracking data
    delete feedingData[petId];
    delete wetFeedings[petId];
    delete wetFoodOverrides[petId];
    delete wetFoodEaten[petId];
    delete wetFoodRecordedMeal[petId];

    // Reset form if this pet was not being edited
    if (editingPetId === petId) {
        editingPetId = null;
        petForm.reset();
        petForm.hidden = true;
    }

    displayPetList();
    refreshPetViews();
}

function getPetAppearance(pet) {
    return {
        avatar: pet.appearance?.avatar ?? "default",
        color: pet.appearance?.color ?? "#dce8df",
        photo: pet.appearance?.photo ?? null
    };
}

function getContrastColor(hexColor) {
    const rgb = hexColor.replace("#", "").match(/.{2}/g).map(value => {
        const channel = parseInt(value, 16) / 255;

        return channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
    });

    const luminance =
        0.2126 * rgb[0] +
        0.7152 * rgb[1] +
        0.0722 * rgb[2];

    return luminance > 0.179 ? "#222222" : "#ffffff";
}

function createPetAvatar(pet) {
    const appearance = getPetAppearance(pet);

    const avatar = document.createElement("span");
    avatar.className = "pet-avatar";
    avatar.style.backgroundColor = appearance.color;
   
    if (appearance.avatar === "photo" && appearance.photo) {
        const image = document.createElement("img");
        image.src = appearance.photo;
        image.alt = `${getPetDisplayName(pet)}'s photo`;
        image.className = "pet-avatar-photo";

        avatar.appendChild(image);
        return avatar;
    }

    avatar.style.color = getContrastColor(appearance.color);

    const selectedAvatar =
        appearance.avatar === "default"
            ? pet.species
            : appearance.avatar;

    if (selectedAvatar === "initial") {
        avatar.textContent = getPetDisplayName(pet).charAt(0).toUpperCase();
        return avatar;
    }

    const iconPaths = {
        cat: `
            <path d="
                    M4 9
                    L3.5 4
                    L8.5 7
                    Q12 6 15.5 7
                    L20.5 4
                    L20 9
                    C21 13 20 17 17 19
                    Q12 22 7 19
                    C4 17 3 13 4 9
                    Z
                "/>
                <path d="M8.5 13h.01M15.5 13h.01"/>
                <path d="m11 16 1 1 1-1"/>
        `,
        dog: `
            <path d="M8 6 4 4 2 10l3 3"/>
            <path d="m16 6 4-2 2 6-3 3"/>
            <path d="M5 11a7 7 0 0 1 14 0v4a7 7 0 0 1-14 0v-4Z"/>
            <path d="M9 13h.01M15 13h.01"/>
            <path d="m11 17 1 1 1-1"/>
        `,
        paw: `
            <ellipse cx="12" cy="16.5" rx="4.5" ry="3.5"/>
            <ellipse cx="5.5" cy="11" rx="1.5" ry="2"/>
            <ellipse cx="9.5" cy="7.5" rx="1.5" ry="2"/>
            <ellipse cx="14.5" cy="7.5" rx="1.5" ry="2"/>
            <ellipse cx="18.5" cy="11" rx="1.5" ry="2"/>
        `
    };

    const svg = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
    );

    svg.setAttribute("viewBox", "0 0 24 24");

    if (selectedAvatar === "cat") {
        svg.style.transform = "translateY(1px)";
    }

    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.innerHTML = iconPaths[selectedAvatar] ?? iconPaths.paw;

    avatar.appendChild(svg);

    return avatar;
}

function displayPetList() {
    petList.replaceChildren();

    pets.forEach(pet => {
        const row = document.createElement("div");
        row.className = "pet-settings-row";

        const avatar = createPetAvatar(pet);

        const name = document.createElement("span");
        const status = pet.trackingStatus ?? "active";
        name.textContent = isActivePet(pet)
            ? getPetDisplayName(pet)
            : `${getPetDisplayName(pet)} (${status})`;

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "Edit";

        editButton.addEventListener("click", () => {
            editingPetId = pet.id;
            document.getElementById("pet-name").value = pet.name;
            document.getElementById("pet-nickname").value = pet.nickname ?? "";
            document.getElementById("pet-tracking-status").value = pet.trackingStatus ?? "active";
            document.getElementById("pet-species").value = pet.species;
            document.getElementById("pet-birthdate").value = pet.birthdate ?? "";
            document.getElementById("pet-daily-calories").value = pet.dailyCalories > 0 ? pet.dailyCalories : "";
            document.getElementById("pet-sex").value = pet.sex ?? "";
            document.getElementById("pet-sterilization").value = pet.sterilizationStatus ?? "unknown";
            document.getElementById("pet-breed").value = pet.breed ?? "";
            document.getElementById("pet-coloring").value = pet.coloring ?? "";

            // Restore saved microchip information
            microchippedSelect.value = pet.microchip?.isMicrochipped ? "yes" : "no";

            document.getElementById("pet-microchip-number").value = pet.microchip?.number ?? "";
            document.getElementById("pet-microchip-company").value = pet.microchip?.registrationCompany ?? "";

            updateMicrochipFields();

            document.getElementById("pet-allergies").value = pet.medical?.allergies ?? "";
            document.getElementById("pet-conditions").value = pet.medical?.conditions ?? "";
            document.getElementById("pet-medications").value = pet.medical?.medications ?? "";
            document.getElementById("pet-dietary-restrictions").value = pet.medical?.dietaryRestrictions ?? "";
            document.getElementById("pet-medical-notes").value = pet.medical?.notes ?? "";

            document.getElementById("pet-vet-clinic").value = pet.veterinary?.clinic ?? "";
            document.getElementById("pet-vet-name").value = pet.veterinary?.veterinarian ?? "";
            document.getElementById("pet-vet-phone").value = pet.veterinary?.phone ?? "";
            document.getElementById("pet-vet-last-visit").value = pet.veterinary?.lastVisit ?? "";
            document.getElementById("pet-vet-next-appointment").value = pet.veterinary?.nextAppointment ?? "";
            
            previousVetsList.replaceChildren();

            (pet.veterinary?.previousVets ?? []).forEach(vet => {
                addPreviousVetEntry(vet);
            });

            const appearance = getPetAppearance(pet);

            document.getElementById("pet-avatar").value = appearance.avatar;
            document.getElementById("pet-color").value = appearance.color;

            petPhotoInput.value = "";
            updatePetPhotoField();

            document.getElementById("pet-form-title").textContent = `Edit ${getPetDisplayName(pet)}`;
            petForm.hidden = false;
        });

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "Stop Tracking";
        removeButton.hidden = !isActivePet(pet);

        removeButton.setAttribute("aria-label", `Remove ${getPetDisplayName(pet)} from active tracking`);

        removeButton.addEventListener("click", () => {
            removePet(pet.id);
        });

        row.append(avatar, name, editButton, removeButton);
        petList.appendChild(row);
    });
}

function refreshPetViews() {
    // Refresh pet-dependent interfaces after profile change
    updatePetSelectOptions();
    displayDryFoodCalculator();
    displayWeightHistory();
    displayWeightChart();
    displayWeighInReminders();
    displayFeedingHistory();
    refreshHistoricalPetOptions?.();
}

function updatePetSelectOptions() {
    const selectors = [
        weightPetSelect,
        weightChartFilter,
        document.getElementById("historyPetFilter")
    ];

    selectors.forEach(select => {
        const previousValue = select.value;
        const hasAllOption = select.id !== "weightPet";

        select.replaceChildren();

        if (hasAllOption) {
            const allOption = document.createElement("option");
            allOption.value = "all";
            allOption.textContent = "All Pets";
            select.appendChild(allOption);
        }

        // Only active pets can receive new weigh-ins
        // Historical views include inactive pets

        const selectablePets = select.id === "weightPet"
            ? pets.filter(isActivePet)
            : pets;

        selectablePets.forEach(pet => {
            const option = document.createElement("option");
            option.value = pet.id;
            option.textContent = getPetDisplayName(pet);
            select.appendChild(option);
        });

        // Restore previous selection if it is still valid
        if ([...select.options].some(option => option.value === previousValue)) {
            select.value = previousValue;
        }
    });
}

displayPetList();
updatePetSelectOptions();

function loadTodaysFeedings() {
    const today = new Date().toLocaleDateString("en-CA");

    const history = JSON.parse(
        localStorage.getItem("feedingHistory") || "[]"
    );

    const todayRecord = history.find(record => record.date === today);

    if (!todayRecord) return;

    /* Restore the shared wet food selection. */
    if (todayRecord.sharedWetFoodType) {
        wetFoodSelect.value = todayRecord.sharedWetFoodType;
        updateWetFoodFlavors();

        if (todayRecord.sharedWetFoodFlavor) {
            proteinSelect.value = todayRecord.sharedWetFoodFlavor;
        }
    }

    /* Support both old and new saved data structures */
    const savedPets = todayRecord.pets || todayRecord.cats || [];
    savedPets.forEach(savedPet => {
        feedingData[savedPet.id] = savedPet.dryFeedings.map(feeding => ({
            ...feeding,
            method: feeding.method ?? (feeding.id === 1 ? "auto" : "manual"),
            time: feeding.time 
                ? feeding.time.padStart(5, "0") 
                : (feeding.id === 1 ? "04:45" : "10:30")
        }));

        wetFoodEaten[savedPet.id] =
            savedPet.wetFoodCompleted ?? savedPet.wetFoodEaten ?? false;

            if (savedPet.wetFood) {
                wetFoodRecordedMeal[savedPet.id] = savedPet.wetFood;
            }

            if (Array.isArray(savedPet.wetFeedings) && savedPet.wetFeedings.length > 0) {
                wetFeedings[savedPet.id] = savedPet.wetFeedings.map(feeding => ({
                    ...feeding,
                    manualQuantity: feeding.manualQuantity ?? false
                }));
            } else if (savedPet.wetFood && wetFoodEaten[savedPet.id]) {
                const meal = savedPet.wetFood;

                wetFeedings[savedPet.id] = [{
                    id: crypto.randomUUID(),
                    time: "",
                    type: meal.type,
                    flavor: meal.flavor,
                    grams: meal.grams,
                    calories: meal.calories,
                    completed: true
                }];
            }

        if (savedPet.usesSharedWetFood === false) {
            wetFoodOverrides[savedPet.id] = {
                type: savedPet.wetFoodType,
                flavor: savedPet.wetFoodFlavor
            };
        } else {
            delete wetFoodOverrides[savedPet.id];
        }
    });
}

function getFeedingHistory() {
    const history = JSON.parse(
        localStorage.getItem("feedingHistory") || "[]"
    );

    return history.sort((a, b) => b.date.localeCompare(a.date));
}

function normalizeFeedingTime(input) {
    if (typeof input !== "string") return null;

    const time = input.trim();
    const timePattern = /^([01]?\d|2[0-3]):[0-5]\d$/;

    if (!timePattern.test(time)) return null;

    const [hours, minutes] = time.split(":");

    return `${hours.padStart(2, "0")}:${minutes}`;
}

function recalculateHistoricalCalories(savedPet) {
    const caloriesPerGram =
        savedPet.dryFoodCaloriesPerGram ?? dryFoodCaloriesPerGram;

    const dryFeedings = savedPet.dryFeedings || [];

    const dryCalories = dryFeedings.reduce((total, feeding) => {
        if (!feeding.completed) return total;

        return total + Number(feeding.grams) * caloriesPerGram;
    }, 0);

    let wetCalories = 0;

    if (Array.isArray(savedPet.wetFeedings)) {
        wetCalories = savedPet.wetFeedings.reduce((total, feeding) => {
            if (!feeding.completed) return total;

            return total + Number(feeding.calories);
        }, 0);
    } else if (
        savedPet.wetFoodCompleted ?? savedPet.wetFoodEaten ?? false
    ) {
        wetCalories = Number(savedPet.wetFood?.calories ?? 0);
    }

    savedPet.dryCalories = dryCalories;
    savedPet.totalCaloriesConsumed = dryCalories + wetCalories;

    return savedPet.totalCaloriesConsumed;
}

function createHistoricalDayRecord(history, date, pet) {
    let dayRecord = history.find(record => record.date === date);

    if (!dayRecord) {
        dayRecord = {
            date,
            sharedWetFoodType: "homemade",
            sharedWetFoodFlavor: "chicken",
            pets: []
        };

        history.push(dayRecord);
    }

    // Older records may use "cats" instead of "pets".
    if (!Array.isArray(dayRecord.pets)) {
        dayRecord.pets = dayRecord.cats || [];
        delete dayRecord.cats;
    }

    let savedPet = dayRecord.pets.find(
        item => item.id === pet.id
    );

    if (!savedPet) {
        savedPet = {
            id: pet.id,
            name: pet.name,
            species: pet.species,
            dailyCalories: pet.dailyCalories,
            dryFoodProduct: "Blue Buffalo Wilderness Indoor Chicken",
            dryFoodCaloriesPerGram,
            dryFeedings: [],
            dryCalories: 0,
            wetFeedings: [],
            usesSharedWetFood: true,
            wetFoodType: "homemade",
            wetFoodFlavor: "chicken",
            wetFood: null,
            wetFoodCompleted: false,
            totalCaloriesConsumed: 0
        };

        dayRecord.pets.push(savedPet);
    }

    return { dayRecord, savedPet };
}

function saveFeedingToHistoricalDate(date, petId, feedingType, feeding) {
    const today = new Date().toLocaleDateString("en-CA");
    const parsedDate = new Date(`${date}T12:00:00`);

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toLocaleDateString("en-CA") !== date ||
        date >= today
    ) {
        return false;
    }

    const pet = pets.find(item => item.id === petId);
    if (!pet) return false;

    const grams = Number(feeding.grams);
    const time = normalizeFeedingTime(feeding.time);

    if (!Number.isFinite(grams) || grams <= 0 || !time) {
        return false;
    }

    let calories;

    if (feedingType === "wet") {
        calories = calculateWetServingCalories(
            pet,
            feeding.type,
            feeding.flavor,
            grams
        );

        if (!Number.isFinite(calories) || calories <= 0) {
            return false;
        }
    } else if (feedingType === "dry") {
        calories = grams * dryFoodCaloriesPerGram;
    } else {
        return false;
    }

    const history = JSON.parse(
        localStorage.getItem("feedingHistory") || "[]"
    );

    const { savedPet } = createHistoricalDayRecord(
        history,
        date,
        pet
    );

    if (feedingType === "dry") {
        savedPet.dryFeedings.push({
            id: crypto.randomUUID(),
            grams,
            time,
            calories,
            completed: true,
            method: "manual"
        });
    } else {
        savedPet.wetFeedings.push({
            id: crypto.randomUUID(),
            type: feeding.type,
            flavor: feeding.flavor,
            grams,
            time,
            calories,
            completed: true
        });
    }

    recalculateHistoricalCalories(savedPet);

    localStorage.setItem(
        "feedingHistory",
        JSON.stringify(history)
    );

    return true;
}

function showDuplicateFeedingDialog(petName, time, existingGrams, newGrams) {
    return new Promise(resolve => {
        const dialog = document.createElement("dialog");
        dialog.className = "duplicate-feeding-dialog";

        const heading = document.createElement("h3");
        heading.textContent = "Feeding already recorded";

        const description = document.createElement("p");
        description.textContent =
            `${petName} already has ${existingGrams} g recorded at ${time}. ` +
            `What would you like to do with the additional ${newGrams} g?`;

        const actions = document.createElement("div");
        actions.className = "duplicate-feeding-actions";

        const choices = [
            {
                label: `Add to existing (${existingGrams + newGrams} g total)`,
                value: "combine",
                className: "primary"
            },
            {
                label: `Create separate feeding (${newGrams} g)`,
                value: "new",
                className: "secondary"
            },
            {
                label: "Cancel",
                value: "cancel",
                className: "cancel"
            }
        ];

        let selectedAction = "cancel";

        choices.forEach(choice => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = choice.label;
            button.className = choice.className;

            button.addEventListener("click", () => {
                selectedAction = choice.value;
                dialog.close();
            });

            actions.appendChild(button);
        });

        dialog.append(heading, description, actions);
        document.body.appendChild(dialog);

        dialog.addEventListener("close", () => {
            dialog.remove();
            resolve(selectedAction);
        }, { once: true });

        dialog.showModal();
    });
}


function showHistoricalWetFeedingDialog(petName) {
    return new Promise(resolve => {
        const dialog = document.createElement("dialog");
        dialog.className = "duplicate-feeding-dialog";

        const form = document.createElement("form");
        form.className = "historical-wet-form";

        const heading = document.createElement("h3");
        heading.textContent = `Add wet feeding for ${petName}`;

        const typeLabel = document.createElement("label");
        typeLabel.textContent = "Food type";

        const typeSelect = document.createElement("select");

        [
            ["homemade", "Homemade (Balance IT)"],
            ["canned", "Canned (Halo)"]
        ].forEach(([value, label]) => {
            const option = new Option(label, value);
            typeSelect.add(option);
        });

        const flavorLabel = document.createElement("label");
        flavorLabel.textContent = "Flavor";

        const flavorSelect = document.createElement("select");

        function updateFlavors() {
            flavorSelect.replaceChildren();

            const flavors = typeSelect.value === "canned"
                ? ["chicken", "salmon", "turkey"]
                : ["chicken", "turkey"];

            flavors.forEach(flavor => {
                flavorSelect.add(new Option(
                    flavor[0].toUpperCase() + flavor.slice(1),
                    flavor
                ));
            });
        }

        typeSelect.addEventListener("change", updateFlavors);
        updateFlavors();

        const gramsLabel = document.createElement("label");
        gramsLabel.textContent = "Quantity (g)";

        const gramsInput = document.createElement("input");
        gramsInput.type = "number";
        gramsInput.min = "0.1";
        gramsInput.step = "any";
        gramsInput.required = true;

        const timeLabel = document.createElement("label");
        timeLabel.textContent = "Feeding time";

        const timeInput = document.createElement("input");
        timeInput.type = "time";
        timeInput.required = true;
        timeInput.value = "18:00";

        const actions = document.createElement("div");
        actions.className = "duplicate-feeding-actions";

        const saveButton = document.createElement("button");
        saveButton.type = "submit";
        saveButton.className = "primary";
        saveButton.textContent = "Add Feeding";

        const cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.className = "cancel";
        cancelButton.textContent = "Cancel";

        cancelButton.addEventListener("click", () => dialog.close());

        actions.append(saveButton, cancelButton);

        form.append(
            heading,
            typeLabel, typeSelect,
            flavorLabel, flavorSelect,
            gramsLabel, gramsInput,
            timeLabel, timeInput,
            actions
        );

        dialog.appendChild(form);
        document.body.appendChild(dialog);

        let result = null;

        form.addEventListener("submit", event => {
            event.preventDefault();

            const grams = Number(gramsInput.value);

            if (!Number.isFinite(grams) || grams <= 0) {
                gramsInput.setCustomValidity(
                    "Enter a quantity greater than zero."
                );
                gramsInput.reportValidity();
                return;
            }

            result = {
                type: typeSelect.value,
                flavor: flavorSelect.value,
                grams,
                time: timeInput.value
            };

            dialog.close();
        });

        gramsInput.addEventListener("input", () => {
            gramsInput.setCustomValidity("");
        });

        dialog.addEventListener("close", () => {
            dialog.remove();
            resolve(result);
        }, { once: true });

        dialog.showModal();
    });
}

/* Allow input of historical feeding record if non exists */
function addHistoricalDryFeeding(date, petId, grams, time, duplicateAction = "new") {
    const history = JSON.parse(localStorage.getItem("feedingHistory") || "[]");
    const dayRecord = history.find(record => record.date === date);

    if (!dayRecord) return false;

    const savedPets = dayRecord.pets || dayRecord.cats || [];
    const savedPet = savedPets.find(pet => pet.id === petId);

    if (!savedPet) return false;

    if (!Array.isArray(savedPet.dryFeedings)) {
        savedPet.dryFeedings = [];
    }

    const caloriesPerGram = savedPet.dryFoodCaloriesPerGram ?? dryFoodCaloriesPerGram;

    const existingFeeding = savedPet.dryFeedings.find(
        feeding => normalizeFeedingTime(feeding.time) === time
    );

     if (existingFeeding && duplicateAction === "combine") {
        existingFeeding.grams = Number(existingFeeding.grams) + grams;
        existingFeeding.calories =
            existingFeeding.grams * caloriesPerGram;
        existingFeeding.completed = true;
    } else if (duplicateAction === "new") {
        savedPet.dryFeedings.push({
            id: crypto.randomUUID(),
            grams,
            time,
            calories: grams * caloriesPerGram,
            completed: true,
            method: "manual"
        });
    } else {
        return false;
    }

    /* Recalculate calories using this pet's saved food density */
    recalculateHistoricalCalories(savedPet);

    localStorage.setItem(
        "feedingHistory",
        JSON.stringify(history)
    );
    return true;
}


function addHistoricalWetFeeding(date, petId, feeding, action = "new") {
    const history = JSON.parse(
        localStorage.getItem("feedingHistory") || "[]"
    );

    const dayRecord = history.find(record => record.date === date);
    if (!dayRecord) return false;

    const savedPet = (dayRecord.pets || dayRecord.cats || [])
        .find(pet => pet.id === petId);

    if (!savedPet) return false;

    const currentPet = pets.find(pet => pet.id === petId) || savedPet;
    const time = normalizeFeedingTime(feeding.time);
    const grams = Number(feeding.grams);

    if (!time || !Number.isFinite(grams) || grams <= 0) {
        return false;
    }

    const calories = calculateWetServingCalories(
        currentPet,
        feeding.type,
        feeding.flavor,
        grams
    );

    if (!Number.isFinite(calories) || calories <= 0) {
        return false;
    }

    // Convert older single-meal records before adding new feedings.
    if (!Array.isArray(savedPet.wetFeedings)) {
        savedPet.wetFeedings = [];

        if (savedPet.wetFood) {
            savedPet.wetFeedings.push({
                id: crypto.randomUUID(),
                time: "",
                type: savedPet.wetFood.type,
                flavor: savedPet.wetFood.flavor,
                grams: savedPet.wetFood.grams,
                calories: savedPet.wetFood.calories,
                completed: savedPet.wetFoodCompleted ??
                    savedPet.wetFoodEaten ?? false
            });
        }
    }

    const existing = savedPet.wetFeedings.find(item =>
        normalizeFeedingTime(item.time) === time &&
        item.type === feeding.type &&
        item.flavor === feeding.flavor
    );

    if (action === "combine") {
        if (!existing) return false;

        existing.grams = Number(existing.grams) + grams;
        existing.calories = calculateWetServingCalories(
            currentPet,
            existing.type,
            existing.flavor,
            existing.grams
        );
        existing.completed = true;
    } else if (action === "new") {
        savedPet.wetFeedings.push({
            id: crypto.randomUUID(),
            time,
            type: feeding.type,
            flavor: feeding.flavor,
            grams,
            calories,
            completed: true
        });
    } else {
        return false;
    }

    recalculateHistoricalCalories(savedPet);

    localStorage.setItem("feedingHistory", JSON.stringify(history));
    return true;
}

function updateFeedingHistoryRecord(date, petId, feedingType, feedingId, changes) {
    const history = JSON.parse(
        localStorage.getItem("feedingHistory") || "[]"
    );

    const dayRecord = history.find(record => record.date === date);

    if (!dayRecord) {
        /* console.error("Feeding history date not found:", date); */
        return false;
    }

    const savedPets = dayRecord.pets || dayRecord.cats || [];
    const savedPet = savedPets.find(pet => pet.id === petId);

    if (!savedPet) {
        /* console.error("Pet not found in feeding history:", petId); */
        return false;
    }

    const feedings = feedingType === "wet"
        ? savedPet.wetFeedings
        : savedPet.dryFeedings;

    if (!Array.isArray(feedings)) {
        console.error("Feeding records unavailable:", feedingType);
        return false;
    }

    const feeding = feedings.find(item => item.id === feedingId);

    if (!feeding) {
        console.error("Feeding not found:", feedingId);
        return false;
    }

    Object.assign(feeding, changes);
    
    if (feedingType === "dry" && "grams" in changes) {
    feeding.calories = feeding.grams *
        (savedPet.dryFoodCaloriesPerGram ?? dryFoodCaloriesPerGram);
    }
    
    if (feedingType === "wet" && "grams" in changes) {
        const petForCalculation =
            pets.find(pet => pet.id === petId) || savedPet;

        feeding.calories = calculateWetServingCalories(
            petForCalculation,
            feeding.type,
            feeding.flavor,
            feeding.grams
        );
    }

    recalculateHistoricalCalories(savedPet);

    localStorage.setItem("feedingHistory", JSON.stringify(history));

    return true;
}

function deleteFeedingHistoryRecord(date, petId, feedingType, feedingId) {
    const history = JSON.parse(
        localStorage.getItem("feedingHistory") || "[]"
    );

    const dayRecord = history.find(record => record.date === date);

    if (!dayRecord) return false;

    const savedPets = dayRecord.pets || dayRecord.cats || [];
    const savedPet = savedPets.find(pet => pet.id === petId);

    if (!savedPet) return false;

    const feedings = feedingType === "dry"
        ? savedPet.dryFeedings
        : savedPet.wetFeedings;

    if (!Array.isArray(feedings)) return false;

    const feedingIndex = feedings.findIndex(
        feeding => feeding.id === feedingId
    );

    if (feedingIndex === -1) return false;

    feedings.splice(feedingIndex, 1);

    recalculateHistoricalCalories(savedPet);

    localStorage.setItem(
        "feedingHistory",
        JSON.stringify(history)
    );

    return true;
}

/* Show saved feeding history */
function displayFeedingHistory() {
    const container = document.getElementById("feedingHistory");
    const history = getFeedingHistory();

    const selectedPet = document.getElementById("historyPetFilter").value;
    const startDate = document.getElementById("historyStartDate").value;
    const endDate = document.getElementById("historyEndDate").value;

    const filteredHistory = history.filter(record =>
        (!startDate || record.date >= startDate) &&
        (!endDate || record.date <= endDate) && 
        (
            selectedPet === "all" ||
            (record.pets || record.cats || []).some(
                pet => pet.id === selectedPet
            )
        )
    );

    container.replaceChildren();

    if (filteredHistory.length === 0) {
        const message = document.createElement("p");
        message.textContent = history.length === 0 
            ? "No feeding history saved yet."
            : "No feeding records match your filters";
        container.appendChild(message);
        return;
    }

    filteredHistory.forEach(record => {
        const card = document.createElement("div");
        card.className = "history-card";

        const heading = document.createElement("h3");

        const date = new Date(`${record.date}T12:00:00`);

        heading.textContent = date.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric"
        });

        card.appendChild(heading);

        const savedPets = record.pets || record.cats || [];

        const visiblePets = selectedPet === "all"
            ? savedPets
            : savedPets.filter(pet => pet.id === selectedPet);

        visiblePets.forEach(pet => {
            const currentPet = pets.find(p => p.id === pet.id);
            const displayName = currentPet
                ? getPetDisplayName(currentPet)
                : pet.name;

            const summary = document.createElement("p");

            const historicalDryCalories = pet.dryCalories ??
                (pet.dryFeedings || []).reduce((total, feeding) => {
                    if (!feeding.completed) return total;

                    const calories = feeding.calories ??
                        feeding.grams * (pet.dryFoodCaloriesPerGram ?? 3.674);

                    return total + calories;
                }, 0);

            const historicalWetCalories = (pet.wetFoodCompleted ?? pet.wetFoodEaten ?? false)
                ? (pet.wetFood?.calories ?? 0)
                : 0;

            const consumedCalories = pet.totalCaloriesConsumed ??
                (historicalDryCalories + historicalWetCalories);

            summary.textContent =
                `${displayName}: ${consumedCalories.toFixed(1)} / ${pet.dailyCalories.toFixed(1)} kcal consumed`;

            const details = document.createElement("details");

            const detailsHeading = document.createElement("summary");
            detailsHeading.textContent = "View feeding details";

            details.appendChild(detailsHeading);
            const editButton = document.createElement("button");

            const dryHeading = document.createElement("h4");
            dryHeading.textContent = "Dry Food";
            details.appendChild(dryHeading);

            const addDryFeedingButton = document.createElement("button");
            addDryFeedingButton.type = "button";
            addDryFeedingButton.textContent = "Add Dry Feeding";

            addDryFeedingButton.addEventListener("click", async () => {
                const gramsInput = prompt(`Enter dry food quantity in grams for ${displayName}:`)
            
                if (gramsInput === null) return;

                const grams = Number(gramsInput);

                if (
                    gramsInput.trim() === "" ||
                    !Number.isFinite(grams) ||
                    grams <= 0
                ) {
                    alert("Enter a valid quantity greater than zero.");
                    return;
                }

                const time = prompt("Enter feeding time (HH:MM, 24 hour format):", "10:30");

                if (time === null) return;

                const normalizedTime = normalizeFeedingTime(time);

                if (normalizedTime === null) {
                    alert("Enter a valid time, such as 4:45 or 10:30.");
                    return;
                }

                let duplicateAction = "new";

                const history = JSON.parse(localStorage.getItem("feedingHistory") || "[]");

                const dayRecord = history.find(
                    day => day.date === record.date
                );

                const savedPet = (dayRecord?.pets || dayRecord?.cats || [])
                    .find(saved => saved.id === pet.id);

                if (!savedPet) {
                    alert("Historical pet record not found.");
                    return;
                }

                const existingFeeding = (savedPet.dryFeedings || []).find(
                    feeding => 
                        normalizeFeedingTime(feeding.time) === normalizedTime
                );

                if (existingFeeding) {
                    duplicateAction = await showDuplicateFeedingDialog(
                        displayName,
                        normalizedTime,
                        Number(existingFeeding.grams),
                        grams
                    );

                    if (duplicateAction === "cancel") return;
                }

                const added = addHistoricalDryFeeding(
                    record.date,
                    pet.id,
                    grams,
                    normalizedTime,
                    duplicateAction
                );

                if (added) {
                    displayFeedingHistory();
                } else {
                    alert("Unable to add feeding to this historical record.");
                }

            });

            details.appendChild(addDryFeedingButton);

            if (!pet.dryFeedings || pet.dryFeedings.length === 0) {
                const message = document.createElement("p");
                message.textContent = "No dry feedings recorded.";
                details.appendChild(message);
            }

            (pet.dryFeedings || []).forEach((feeding, index) => {

                const feedingItem = document.createElement("p");

                const calories = feeding.calories ??
                    feeding.grams * (pet.dryFoodCaloriesPerGram ?? 3.674);

                const recordedTime = feeding.time
                ? new Date(`2000-01-01T${feeding.time}:00`)
                    .toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit"
                    })
                    : "Time not recorded";

                feedingItem.textContent =
                    `Feeding ${index + 1}: ${feeding.grams} g ` +
                    `(${calories.toFixed(1)} kcal) — ` +
                    `${recordedTime} - ` +
                    (feeding.completed ? "Eaten" : "Not eaten");

                details.appendChild(feedingItem);
                
                const editDryGramsButton = document.createElement("button");
                editDryGramsButton.type = "button";
                editDryGramsButton.textContent = "Edit";

                editDryGramsButton.addEventListener("click", () => {
                    const input = prompt(
                        `Enter the new dry food quantity in grams for ${displayName}, feeding ${index + 1}:`,
                        feeding.grams.toFixed(1)
                    );

                    if (input === null) return;

                    if (
                        input.trim() === "" ||
                        !Number.isFinite(Number(input)) ||
                        Number(input) < 0
                    ) {
                        alert("Enter a valid, non-negative quantity.");
                        return;
                    }

                    const updated = updateFeedingHistoryRecord(
                        record.date,
                        pet.id,
                        "dry",
                        feeding.id,
                        { grams: Number(input) }
                    );

                    if (updated) {
                        displayFeedingHistory();
                    }
                });

                details.appendChild(editDryGramsButton); 

                const editDryTimeButton = document.createElement("button");
                editDryTimeButton.type = "button";
                editDryTimeButton.textContent = "Edit Time";

                editDryTimeButton.addEventListener("click", () => {
                    const input = prompt(
                        `Enter the feeding time for ${displayName}'s dry feeding ${index + 1} (HH:MM, 24-hour format):`,
                        feeding.time || ""
                    );

                    if (input === null) return;

                    const normalizedTime = normalizeFeedingTime(input);

                    if (normalizedTime === null) {
                        alert("Enter a valid time in HH:MM format, such as 4:45 or 10:30.");
                        return;
                    }

                    const updated = updateFeedingHistoryRecord(
                        record.date,
                        pet.id,
                        "dry",
                        feeding.id,
                        { time: normalizedTime }
                    );

                    if (updated) {
                        displayFeedingHistory();
                    }
                });

                details.appendChild(editDryTimeButton);

                const toggleDryCompletedButton = document.createElement("button");
                toggleDryCompletedButton.type = "button";

                toggleDryCompletedButton.textContent = feeding.completed
                    ? "Mark Not Eaten"
                    : "Mark Eaten";

                toggleDryCompletedButton.addEventListener("click", () => {
                    const updated = updateFeedingHistoryRecord(
                        record.date,
                        pet.id,
                        "dry",
                        feeding.id,
                        { completed: !feeding.completed }
                    );

                    if (updated) {
                        displayFeedingHistory();
                    }
                });

                details.appendChild(toggleDryCompletedButton);

                const deleteDryButton = document.createElement("button");
                deleteDryButton.type = "button";
                deleteDryButton.textContent = "Delete";

                deleteDryButton.addEventListener("click", () => {
                    const confirmed = confirm(
                        `Permanently delete ${displayName}'s dry feeding ${index + 1} from ${record.date}?`
                    );

                    if (!confirmed) return;

                    const deleted = deleteFeedingHistoryRecord(
                        record.date,
                        pet.id,
                        "dry",
                        feeding.id
                    );

                    if (deleted) {
                        displayFeedingHistory();
                    } else {
                        alert("Unable to delete the feeding record.");
                    }
                });

                details.appendChild(deleteDryButton);

            });

            const wetHeading = document.createElement("h4");
            wetHeading.textContent = "Wet Food";
            details.appendChild(wetHeading);

            const addWetFeedingButton = document.createElement("button");
            addWetFeedingButton.type = "button";
            addWetFeedingButton.textContent = "Add Wet Feeding";

            addWetFeedingButton.addEventListener("click", async () => {
                const feeding = await showHistoricalWetFeedingDialog(displayName);

                if (!feeding) return;

                const history = getFeedingHistory();
                const dayRecord = history.find(day => day.date === record.date);

                const savedPet = (dayRecord?.pets || dayRecord?.cats || [])
                    .find(saved => saved.id === pet.id);

                if (!savedPet) return;

                const currentPet = pets.find(p => p.id === pet.id) || savedPet;

                const calories = calculateWetServingCalories(
                    currentPet,
                    feeding.type,
                    feeding.flavor,
                    feeding.grams
                );

                if (!Number.isFinite(calories) || calories <= 0) {
                    alert("No valid calorie calculation is available for this food.");
                    return;
                }

                const existing = (savedPet.wetFeedings || []).find(item =>
                    normalizeFeedingTime(item.time) === feeding.time &&
                    item.type === feeding.type &&
                    item.flavor === feeding.flavor
                );

                let action = "new";

                if (existing) {
                    action = await showDuplicateFeedingDialog(
                        displayName,
                        feeding.time,
                        Number(existing.grams),
                        feeding.grams
                    );

                    if (action === "cancel") return;
                }

                const added = addHistoricalWetFeeding(
                    record.date,
                    pet.id,
                    feeding,
                    action
                );

                if (added) {
                    displayFeedingHistory();
                } else {
                    alert("Unable to save the wet feeding.");
                }
            });

            details.appendChild(addWetFeedingButton);

            if (Array.isArray(pet.wetFeedings)) {

                if (pet.wetFeedings.length === 0) {
                    const message = document.createElement("p");
                    message.textContent = "No wet feedings recorded.";
                    details.appendChild(message);
                }
                pet.wetFeedings.forEach((feeding, index) => {
                    const feedingItem = document.createElement("p");

                    const recordedTime = feeding.time
                        ? new Date(`2000-01-01T${feeding.time}:00`)
                            .toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit"
                            })
                        : "Time not recorded";

                    feedingItem.textContent =
                        `Wet Feeding ${index + 1}: ` +
                        `${feeding.flavor} (${feeding.type}) — ` +
                        `${feeding.grams.toFixed(1)} g, ` +
                        `${feeding.calories.toFixed(1)} kcal — ` +
                        `${recordedTime} — ` +
                        (feeding.completed ? "Eaten" : "Not eaten");

                    details.appendChild(feedingItem);             
                    
                    const editButton = document.createElement("button");
                    editButton.type = "button";
                    editButton.textContent = "Edit";
                    editButton.setAttribute(
                        "aria-label",
                        `Edit ${displayName} wet feeding ${index + 1}`
                    );

                    editButton.addEventListener("click", () => {
                        const input = prompt(
                            `Enter the new quantity in grams for ${displayName}'s wet feeding ${index + 1}:`,
                            feeding.grams.toFixed(1)
                        );

                        if (input === null) return;

                        if (
                            input.trim() === "" ||
                            !Number.isFinite(Number(input)) ||
                            Number(input) < 0
                        ) {
                            alert("Enter a valid, non-negative quantity.");
                            return;
                        }

                        const updated = updateFeedingHistoryRecord(
                            record.date,
                            pet.id,
                            "wet",
                            feeding.id,
                            { grams: Number(input) }
                        );

                        if (updated) {
                            displayFeedingHistory();
                        }
                    });

                    details.appendChild(editButton);

                    const editTimeButton = document.createElement("button");
                    editTimeButton.type = "button";
                    editTimeButton.textContent = "Edit Time";

                    editTimeButton.setAttribute(
                        "aria-label",
                        `Edit ${displayName} wet feeding ${index + 1} time`
                    );

                    editTimeButton.addEventListener("click", () => {
                        const input = prompt(
                            `Enter the feeding time for ${displayName} (HH:MM, 24-hour format):`,
                            feeding.time || ""
                        );

                        if (input === null) return;

                        const normalizedTime = normalizeFeedingTime(input);

                        if (normalizedTime === null) {
                            alert("Enter a valid time in HH:MM format, such as 18:30.");
                            return;
                        }

                        const updated = updateFeedingHistoryRecord(
                            record.date,
                            pet.id,
                            "wet",
                            feeding.id,
                            { time: normalizedTime }
                        );

                        if (updated) {
                            displayFeedingHistory();
                        }
                    });

                    details.appendChild(editTimeButton);

                    const toggleCompletedButton = document.createElement("button");
                    toggleCompletedButton.type = "button";

                    toggleCompletedButton.textContent = feeding.completed
                        ? "Mark Not Eaten"
                        : "Mark Eaten";

                    toggleCompletedButton.addEventListener("click", () => {
                        const updated = updateFeedingHistoryRecord(
                            record.date,
                            pet.id,
                            "wet",
                            feeding.id,
                            { completed: !feeding.completed }
                        );

                        if (updated) {
                            displayFeedingHistory();
                        }
                    });

                    details.appendChild(toggleCompletedButton);      

                    const deleteWetButton = document.createElement("button");
                    deleteWetButton.type = "button";
                    deleteWetButton.textContent = "Delete";

                    deleteWetButton.addEventListener("click", () => {
                        const confirmed = confirm(
                            `Permanently delete ${displayName}'s wet feeding ${index + 1} from ${record.date}?`
                        );

                        if (!confirmed) return;

                        const deleted = deleteFeedingHistoryRecord(
                            record.date,
                            pet.id,
                            "wet",
                            feeding.id
                        );

                        if (deleted) {
                            displayFeedingHistory();
                        } else {
                            alert("Unable to delete the wet feeding record.");
                        }
                    });

                    details.appendChild(deleteWetButton);

                    });
                    } else {

                // Support records saved before multiple wet feedings existed.
                const wetDescription = document.createElement("p");

                if (pet.wetFood) {
                    wetDescription.textContent =
                        `${pet.wetFood.flavor} (${pet.wetFood.type}) — ` +
                        `${pet.wetFood.grams.toFixed(1)} g, ` +
                        `${pet.wetFood.calories.toFixed(1)} kcal — ` +
                        ((pet.wetFoodCompleted ?? pet.wetFoodEaten ?? false)
                            ? "Eaten"
                            : "Not eaten");
                } else {
                    wetDescription.textContent =
                        "Detailed wet food quantities unavailable for this record.";
                }

                details.appendChild(wetDescription);
            }

            if (
                pet.wetFood?.type === "homemade" &&
                pet.wetFood.ingredients?.length > 0 &&
                (
                    !Array.isArray(pet.wetFeedings) ||
                    pet.wetFeedings.length > 0
                )
            ) {
                const ingredientsHeading = document.createElement("h5");
                ingredientsHeading.textContent = "Recipe Ingredients";

                const ingredientsList = document.createElement("ul");

                pet.wetFood.ingredients.forEach(ingredient => {
                    const listItem = document.createElement("li");

                    listItem.textContent =
                        `${ingredient.name}: ${ingredient.grams.toFixed(1)} g`;

                    ingredientsList.appendChild(listItem);
                });

                details.append(ingredientsHeading, ingredientsList);
            }

            card.append(summary, details);
        });

        container.appendChild(card);
    });
}


function initializeHistoricalDateEntry() {
    const container = document.getElementById("feedingHistory");
    if (!container) return;

    const section = document.createElement("details");
    section.className = "historical-date-entry";

    const summary = document.createElement("summary");
    summary.textContent = "Add a Missed Feeding";

    section.appendChild(summary);

    const controls = document.createElement("div");
    controls.className = "historical-date-controls";

    const dateLabel = document.createElement("label");
    dateLabel.textContent = "Feeding date";

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.required = true;

    const today = new Date();
    today.setDate(today.getDate() - 1);
    dateInput.max = today.toLocaleDateString("en-CA");
    dateInput.value = dateInput.max;

    const petLabel = document.createElement("label");
    petLabel.textContent = "Pet";

    const petSelect = document.createElement("select");

    function refreshPetOptions() {
        petSelect.replaceChildren();

        pets.forEach(pet => {
            petSelect.add(new Option(getPetDisplayName(pet), pet.id));
        });
    }

    refreshPetOptions();

    const dryButton = document.createElement("button");
    dryButton.type = "button";
    dryButton.textContent = "Add Dry Feeding";

    const wetButton = document.createElement("button");
    wetButton.type = "button";
    wetButton.textContent = "Add Wet Feeding";

    async function addFeeding(type) {
        const date = dateInput.value;
        const petId = petSelect.value;

        const pet = pets.find(item => item.id === petId);

        if (!date || !pet) {
            alert("Select a valid date and pet.");
            return;
        }

        const history = getFeedingHistory();
        const existingDay = history.find(
            record => record.date === date
        );

        const existingPet = (
            existingDay?.pets || existingDay?.cats || []
        ).find(item => item.id === petId);

        // Reuse the existing history controls when the selected pet already has a record for that day.
        if (existingPet) {
            alert(
                "A record already exists for this pet and date. " +
                "Use Add Dry Feeding or Add Wet Feeding " +
                "inside that day's Feeding History details."
            );

            document.getElementById("historyPetFilter").value = "all";
            document.getElementById("historyStartDate").value = date;
            document.getElementById("historyEndDate").value = date;

            displayFeedingHistory();
            return;
        }

        let feeding;

        if (type === "wet") {
            feeding = await showHistoricalWetFeedingDialog(
                getPetDisplayName(pet)
            );

            if (!feeding) return;
        } else {
            const gramsInput = prompt(
                `Enter dry food quantity in grams for ${getPetDisplayName(pet)}:`
            );

            if (gramsInput === null) return;

            const grams = Number(gramsInput);

            if (
                gramsInput.trim() === "" ||
                !Number.isFinite(grams) ||
                grams <= 0
            ) {
                alert("Enter a valid quantity greater than zero.");
                return;
            }

            const timeInput = prompt(
                "Enter feeding time (HH:MM):",
                "10:30"
            );

            if (timeInput === null) return;

            feeding = {
                grams,
                time: normalizeFeedingTime(timeInput)
            };

            if (!feeding.time) {
                alert("Enter a valid feeding time.");
                return;
            }
        }

        const saved = saveFeedingToHistoricalDate(
            date,
            petId,
            type,
            feeding
        );

        if (!saved) {
            alert("Unable to save the historical feeding.");
            return;
        }

        document.getElementById("historyPetFilter").value = "all";
        document.getElementById("historyStartDate").value = date;
        document.getElementById("historyEndDate").value = date;

        displayFeedingHistory();
    }

    dryButton.addEventListener("click", () => {
        addFeeding("dry");
    });

    wetButton.addEventListener("click", () => {
        addFeeding("wet");
    });

    controls.append(
        dateLabel,
        dateInput,
        petLabel,
        petSelect,
        dryButton,
        wetButton
    );

    section.appendChild(controls);

    const entryContainer = document.getElementById("historicalEntryContainer");
    entryContainer.appendChild(section);

    // Keep pet options current when the pet list changes.
    return refreshPetOptions;
}

/* Filter the feeding history results */
function initializeFeedingHistoryFilters() {
    const petFilter = document.getElementById("historyPetFilter");
    const startDate = document.getElementById("historyStartDate");
    const endDate = document.getElementById("historyEndDate");
    const clearButton = document.getElementById("clearHistoryFilters");

    document.getElementById("applyHistoryFilters")
        .addEventListener("click", displayFeedingHistory);
    
    clearButton.addEventListener("click", () => {
        petFilter.value = "all";
        startDate.value = "";
        endDate.value = "";
        displayFeedingHistory();
    });
}

loadTodaysFeedings();
displayDryFoodCalculator();
updateAutomaticFeedings();
displayDryFoodCalculator();
initializeFeedingHistoryFilters();
const refreshHistoricalPetOptions = initializeHistoricalDateEntry();
displayFeedingHistory();