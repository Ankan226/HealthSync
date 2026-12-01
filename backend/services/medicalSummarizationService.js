function buildFallbackReportSummary(documentText, language) {
  const snippet = String(documentText || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);

  if (language === "Hindi") {
    return [
      "1. समग्र सारांश",
      snippet
        ? `फ्री-टियर AI सीमा के कारण संक्षिप्त सारांश उपलब्ध कराया गया है। रिपोर्ट का अंश: "${snippet}"`
        : "फ्री-टियर AI सीमा के कारण फिलहाल विस्तृत सारांश उपलब्ध नहीं है।",
      "",
      "2. महत्वपूर्ण निष्कर्ष",
      "• रिपोर्ट के सभी विवरणों की पुष्टि के लिए मूल दस्तावेज़ देखें।",
      "",
      "3. ध्यान देने योग्य मान",
      "• कृपया रिपोर्ट में दिए गए संदर्भ मान और फ़्लैग जांचें।",
      "",
      "4. चिकित्सा शब्द",
      "• प्रयोगशाला मानों का अर्थ आपके लक्षणों और इतिहास पर निर्भर करता है।",
      "",
      "5. आगे क्या करें",
      "• इस रिपोर्ट के बारे में अपने डॉक्टर से परामर्श करें।",
    ].join("\n");
  }

  return [
    "1. Overall Summary",
    snippet
      ? `Showing a structured summary while free-tier AI models are busy. Extracted report excerpt: "${snippet}"`
      : "Showing a structured fallback while free-tier AI models are busy; please review the report details directly.",
    "",
    "2. Important Findings",
    "• Review all printed test values and reference ranges in the report carefully.",
    "",
    "3. Values to Notice",
    "• Check any highlighted or out-of-range markers listed in your report.",
    "",
    "4. Medical Terms",
    "• Lab values and clinical notes should be interpreted alongside your medical history.",
    "",
    "5. Next Steps",
    "• Discuss these results with a qualified healthcare professional.",
  ].join("\n");
}