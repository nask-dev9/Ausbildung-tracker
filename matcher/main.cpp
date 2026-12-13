
#include <iostream>
#include <string>
#include <vector>
#include <algorithm>
#include <cctype>
#include <cmath>
#include <nlohmann/json.hpp>

using json = nlohmann::json;

std::string normalize(std::string value) {
    std::transform(value.begin(), value.end(), value.begin(),
        [](unsigned char c) {
            return static_cast<char>(std::tolower(c));
        });
    return value;
}

bool isBlank(const std::string& value) {
    return std::all_of(
        value.begin(),
        value.end(),
        [](unsigned char c) {
            return std::isspace(c);
        }
    );
}

std::string canonicalSkill(const std::string& value) {
    std::string result;

    for (unsigned char c : normalize(value)) {
        if (std::isalnum(c) || c == '+' || c == '#') {
            result += static_cast<char>(c);
        }
    }

    // Common abbreviations and equivalent names.
    if (result == "js") return "javascript";
    if (result == "ts") return "typescript";
    if (result == "cpp") return "c++";
    if (result == "csharp") return "c#";
    if (result == "html5") return "html";
    if (result == "css3") return "css";

    return result;
}

bool hasText(const std::string& text, const std::string& term) {
    return normalize(text).find(normalize(term)) != std::string::npos;
}

std::string getString(const json& obj, const std::string& key) {
    if (obj.contains(key) && obj[key].is_string()) {
        return obj[key].get<std::string>();
    }
    return "";
}

std::vector<std::string> getStringArray(
    const json& obj,
    const std::string& key
) {
    std::vector<std::string> values;

    if (!obj.contains(key) || !obj[key].is_array()) {
        return values;
    }

    for (const auto& item : obj[key]) {
        if (item.is_string() && !item.get<std::string>().empty()) {
            values.push_back(item.get<std::string>());
        }
    }

    return values;
}

bool matchesAny(
    const std::string& text,
    const std::vector<std::string>& terms
) {
    for (const auto& term : terms) {
        if (hasText(text, term)) return true;
    }
    return false;
}

int germanLevelRank(const std::string& level) {
    const std::string value = normalize(level);

    if (value == "a1") return 1;
    if (value == "a2") return 2;
    if (value == "b1") return 3;
    if (value == "b2") return 4;
    if (value == "c1") return 5;
    if (value == "c2") return 6;

    return 0;
}

int educationRank(const std::string& education) {
    const std::string value = normalize(education);

    if (value == "hauptschulabschluss") return 1;
    if (value == "mittlere reife") return 2;
    if (value == "fachhochschulreife") return 3;
    if (value == "abitur") return 4;

    return 0;
}

// Occupational associations only.
// These are NOT confirmed employer requirements.
std::vector<std::string> inferRelevantSkills(
    const std::string& jobText
) {
    if (matchesAny(jobText, {
        "systemintegration",
        "system administrator",
        "systemadministration",
        "netzwerk",
        "network administration"
    })) {
        return {
            "linux", "windows", "networking", "netzwerk",
            "tcp/ip", "server", "hardware",
            "troubleshooting", "active directory",
            "virtualization", "cloud", "powershell",
            "bash", "cybersecurity", "it support"
        };
    }

    if (matchesAny(jobText, {
        "anwendungsentwicklung",
        "application development",
        "softwareentwicklung",
        "software development"
    })) {
        return {
            "programming", "programmierung",
            "c++", "java", "python", "javascript",
            "typescript", "html", "css", "sql",
            "git", "php", "c#", "software development",
            "algorithms"
        };
    }

    if (matchesAny(jobText, {
        "fachinformatiker",
        "informatik",
        "information technology",
        "it specialist"
    })) {
        return {
            "programming", "c++", "java", "python",
            "javascript", "html", "css", "sql",
            "linux", "windows", "networking",
            "hardware", "server", "troubleshooting",
            "git", "it support"
        };
    }

    return {};
}

double calculateSkillScore(
    const std::vector<std::string>& candidateSkills,
    const std::vector<std::string>& relevantSkills,
    json& matchedSkills,
    json& missingSkills
) {
    if (relevantSkills.empty()) return -1.0;

    int matched = 0;

    for (const auto& required : relevantSkills) {
        const std::string expected = canonicalSkill(required);
        bool found = false;

        for (const auto& candidate : candidateSkills) {
            if (!expected.empty() &&
                expected == canonicalSkill(candidate)) {
                found = true;
                break;
            }
        }

        if (found) {
            matched++;
            matchedSkills.push_back(required);
        } else {
            missingSkills.push_back(required);
        }
    }

    return 100.0 * matched / relevantSkills.size();
}

double calculateFieldScore(
    const std::vector<std::string>& preferredFields,
    const std::string& jobText
) {
    if (preferredFields.empty() || jobText.empty()) return -1.0;

    for (const auto& field : preferredFields) {
        if (hasText(jobText, field) || hasText(field, jobText)) {
            return 100.0;
        }
    }

    if (matchesAny(jobText, {
        "fachinformatiker",
        "informatik"
    })) {
        return 45.0;
    }

    return 20.0;
}

std::string cityName(const std::string& location) {
    const size_t comma = location.find(',');

    if (comma == std::string::npos) {
        return normalize(location);
    }

    return normalize(location.substr(0, comma));
}

double calculateLocationScore(
    const std::vector<std::string>& preferredLocations,
    const std::string& jobLocation
) {
    if (preferredLocations.empty() || isBlank(jobLocation)) {
    return -1.0;
}

         const std::string jobCity = cityName(jobLocation);

if (jobCity.empty()) {
    return -1.0;
}


    for (const auto& preferred : preferredLocations) {
        const std::string preferredCity = cityName(preferred);

        if (!preferredCity.empty() &&
            (jobCity == preferredCity ||
             jobCity.find(preferredCity) != std::string::npos ||
             preferredCity.find(jobCity) != std::string::npos)) {
            return 100.0;
        }
    }

    return 0.0;
}

// German is evaluated only when an explicit job requirement exists.
// Supported job field: requiredGermanLevel.
double calculateGermanScore(
    const std::string& candidateLevel,
    const std::string& requiredLevel
) {
    const int candidate = germanLevelRank(candidateLevel);
    const int required = germanLevelRank(requiredLevel);

    if (candidate == 0 || required == 0) return -1.0;

    return candidate >= required ? 100.0 : 0.0;
}

// Education is evaluated only when an explicit job requirement exists.
// Supported job field: requiredEducationLevel.
double calculateEducationScore(
    const std::string& candidateEducation,
    const std::string& requiredEducation
) {
    const int candidate = educationRank(candidateEducation);
    const int required = educationRank(requiredEducation);

    if (candidate == 0 || required == 0) return -1.0;

    return candidate >= required ? 100.0 : 0.0;
}

struct ScoreResult {
    double score = 0.0;
    double availableWeight = 0.0;

    json breakdown = json::object();
    json matchedSkills = json::array();
    json missingSkills = json::array();
    json potentialSkillGaps = json::array();
    json unknownFactors = json::array();
    json inferredFactors = json::array();

    std::string skillMatchMethod = "unknown";
};

void addFactor(
    ScoreResult& result,
    const std::string& name,
    double percentage,
    double weight,
    const std::string& method
) {
    if (percentage < 0.0) {
        result.unknownFactors.push_back(name);
        return;
    }

    result.breakdown[name] = {
        {"score", std::round(percentage * 100.0) / 100.0},
        {"weight", weight},
        {"method", method}
    };

    result.score += percentage * (weight / 100.0);
    result.availableWeight += weight;

    if (method == "inferred") {
        result.inferredFactors.push_back(name);
    }
}

ScoreResult calculateScore(
    const json& candidate,
    const json& job
) {
    ScoreResult result;

    const auto candidateSkills =
        getStringArray(candidate, "skills");

    const auto preferredFields =
        getStringArray(candidate, "preferredFields");

    const auto preferredLocations =
        getStringArray(candidate, "preferredLocations");

    const std::string jobTitle = getString(job, "title");

    const std::string jobLocation = getString(job, "location");
    const std::string jobField = getString(job, "field");

    const std::string jobText =
        jobTitle + " " + jobField;

    // 1. Skills: 40%
    const auto employerSkills =
        getStringArray(job, "requiredSkills");

    if (!candidateSkills.empty() && !employerSkills.empty()) {
        result.skillMatchMethod = "employer_requirements";

        const double score = calculateSkillScore(
            candidateSkills,
            employerSkills,
            result.matchedSkills,
            result.missingSkills
        );

        addFactor(
            result, "skills", score, 40,
            "employer_requirements"
        );
    }
    else if (!candidateSkills.empty()) {
        const auto inferredSkills =
            inferRelevantSkills(jobText);

        if (!inferredSkills.empty()) {
            result.skillMatchMethod = "inferred";

            const double score = calculateSkillScore(
                candidateSkills,
                inferredSkills,
                result.matchedSkills,
                result.potentialSkillGaps
            );

            addFactor(
                result, "skills", score, 40, "inferred"
            );
        } else {
            result.unknownFactors.push_back("skills");
        }
    } else {
        result.unknownFactors.push_back("skills");
    }

    // 2. Preferred Ausbildung field: 20%
    const double fieldScore = calculateFieldScore(
        preferredFields,
        jobText
    );

    addFactor(
        result, "field", fieldScore, 20, "profile_comparison"
    );

    // 3. Preferred location: 15%
    const double locationScore = calculateLocationScore(
        preferredLocations,
        jobLocation
    );

    addFactor(
        result, "location", locationScore, 15,
        "profile_comparison"
    );

    // 4. German requirement: 15%
    const double germanScore = calculateGermanScore(
        getString(candidate, "germanLevel"),
        getString(job, "requiredGermanLevel")
    );

    addFactor(
        result, "german", germanScore, 15,
        "employer_requirement"
    );

    // 5. Education requirement: 10%
    const double educationScore = calculateEducationScore(
        getString(candidate, "educationLevel"),
        getString(job, "requiredEducationLevel")
    );

    addFactor(
        result, "education", educationScore, 10,
        "employer_requirement"
    );

    // Normalize over factors with sufficient information.
    if (result.availableWeight > 0.0) {
        result.score =
            (result.score / result.availableWeight) * 100.0;
    }

    return result;
}

int main() {
    try {
        std::string input;
        std::string line;

        while (std::getline(std::cin, line)) {
            input += line;
        }

        if (input.empty()) {
            std::cerr << "No JSON input received\n";
            return 1;
        }

        const json data = json::parse(input);

        if (!data.contains("candidate") ||
            !data["candidate"].is_object() ||
            !data.contains("jobs") ||
            !data["jobs"].is_array()) {
            std::cerr
                << "Invalid input: candidate object and jobs array required\n";
            return 1;
        }

        const json& candidate = data["candidate"];
        json results = json::array();

        for (const auto& job : data["jobs"]) {
            if (!job.is_object()) continue;

            const ScoreResult match =
                calculateScore(candidate, job);

            json result = {
                {"job", job},
                {"matchPercentage",
                    std::round(match.score * 100.0) / 100.0},
                {"availableWeight", match.availableWeight},
                {"breakdown", match.breakdown},
                {"matchedSkills", match.matchedSkills},
                {"missingSkills", match.missingSkills},
                {"potentialSkillGaps", match.potentialSkillGaps},
                {"unknownFactors", match.unknownFactors},
                {"inferredFactors", match.inferredFactors},
                {"skillMatchMethod", match.skillMatchMethod},
                {"scoreType", "estimated_potential"}
            };

            results.push_back(result);
        }

        std::sort(results.begin(), results.end(),
            [](const json& a, const json& b) {
                return a["matchPercentage"].get<double>() >
                       b["matchPercentage"].get<double>();
            });

        const json output = {
            {"status", "success"},
            {"results", results}
        };

        std::cout << output.dump() << std::endl;
        return 0;
    }
    catch (const std::exception& error) {
        std::cerr << "Matching error: "
                  << error.what() << '\n';
        return 1;
    }
}
