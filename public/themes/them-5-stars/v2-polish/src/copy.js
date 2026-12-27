export const copy = {
  "schema_notes": "Specification data only; no new DB schema. Replace tokens from verified existing gift contract. The example names in mockups are not runtime data.",
  "priority": "This file and CODEX_TASK_AR.md override all conflicting text embedded in approved preview images. Gender is recipient's actual stored gender; don't infer from name. Neutral variants and fallback phrases are proposed specifically for records lacking valid gender/optional sender, not new text for ordinary gifts.",
  "01_entry": {
    "line1": "بين كل هالنجوم...",
    "line2": {
      "male": "أكو نجمة وحدة إلك.",
      "female": "أكو نجمة وحدة إلج.",
      "neutral": "أكو نجمة وحدة تحمل اسمك."
    }
  },
  "02_search": {
    "title": {
      "male": "دوّر على نجمتك...",
      "female": "دوّري على نجمتج...",
      "neutral": "وين هالنجمة؟"
    },
    "subtitle": "هي الوحيدة اللي تلمع بين النجوم."
  },
  "03_recipient_name": {
    "starlight_name": "{recipientName}",
    "caption": {
      "male": "إنتَ النجمة المميزة بين كل هالنجوم.",
      "female": "إنتِ النجمة المميزة بين كل هالنجوم.",
      "neutral": "إنت النجمة المميزة بين كل هالنجوم."
    },
    "next": {
      "male": "تدري منو اختار هالنجمة إلك؟",
      "female": "تدرين منو اختار هالنجمة إلج؟",
      "neutral": "منو اختار هالنجمة؟"
    }
  },
  "04_sender_envelope": {
    "intro": {
      "male": "هاي النجمة اختارها إلك",
      "female": "هاي النجمة اختارها إلج",
      "neutral": "هاي النجمة اختارها شخص عزيز"
    },
    "sender_name": "{senderName}",
    "open": {
      "male": "افتح الرسالة",
      "female": "افتحي الرسالة",
      "neutral": "رسالة إلك"
    }
  },
  "05_letter": {
    "to": "إلى {recipientName}",
    "body": "{message}",
    "from": "من {senderName}",
    "next": "خلّيها ذكرى"
  },
  "06_optional_photos": {
    "title": "أكو ذكريات ما ينطفي ضوّها.",
    "subtitle": "كل نجمة تخبّي ذكرى.",
    "next": "خلّيها ذكرى"
  },
  "07_keepsake": {
    "outside_title": {
      "male": "كل ما اشتقت، تذكّر نجمتك.",
      "female": "كل ما اشتقتي، تذكّري نجمتج.",
      "neutral": "ضوّ هالنجمة يبقى ذكرى."
    },
    "inside_recipient": "{recipientName}",
    "inside_sender": "من {senderName}",
    "inside_final_phrase": {
      "male": "إنتَ النجم المميز بين كل هالنجوم.",
      "female": "إنتِ النجمة المميزة بين كل هالنجوم.",
      "neutral": "نجمة مميزة بين كل هالنجوم."
    },
    "save": {
      "male": "احفظ الذكرى",
      "female": "احفظي الذكرى",
      "neutral": "حفظ الذكرى"
    },
    "replay": "نعيد الرحلة؟"
  },
  "prohibitions": [
    "لا كلمة تنبض في سطر البحث",
    "لا عبارة نجمة إلج، بين كل هالنجوم داخل الذكرى",
    "لا زر فتح الهدية القديم داخل الثيم",
    "لا حشو أو شعار تسويقي أو نص يضيفه المبرمج",
    "لا عرض undefined أو null أو placeholders حرفياً"
  ]
};
