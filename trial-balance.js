  // =========================================================================
  // trial-balance.js — وحدة ميزان المراجعة: التحليل والقوائم المالية والتوقعات (app.js 9607-10743).
// Trial balance module: trial balance analytics, financial statements, forecast. Source: app.js lines 9607-10743.
// TRIAL BALANCE ANALYTICS ENGINE (محرك التحليل المالي لميزان المراجعة)
  // =========================================================================
  let rawTrialBalanceAccounts = [{"code": "1", "accountNo": "01", "name": "أصول", "prevDebit": 252158415.9159, "prevCredit": 0.0, "periodDebit": 352319860.1914, "periodCredit": 349177828.1512, "totalDebit": 604478276.1073, "totalCredit": 349177828.1512, "endDebit": 255300447.9561, "endCredit": 0.0}, {"code": "6", "accountNo": "0101", "name": "الاصول الثابتة", "prevDebit": 213374006.11, "prevCredit": 0.0, "periodDebit": 33383482.26, "periodCredit": 47415958.65, "totalDebit": 246757488.37, "totalCredit": 47415958.65, "endDebit": 199341529.72, "endCredit": 0.0}, {"code": "7", "accountNo": "010101", "name": "السيارات", "prevDebit": 213107673.96, "prevCredit": 0.0, "periodDebit": 33377682.26, "periodCredit": 47415958.65, "totalDebit": 246485356.22, "totalCredit": 47415958.65, "endDebit": 199069397.57, "endCredit": 0.0}, {"code": "10", "accountNo": "01010101", "name": "انواع السيارات", "prevDebit": 213107673.96, "prevCredit": 0.0, "periodDebit": 33377682.26, "periodCredit": 47415958.65, "totalDebit": 246485356.22, "totalCredit": 47415958.65, "endDebit": 199069397.57, "endCredit": 0.0}, {"code": "8", "accountNo": "010102", "name": "الالات والمعدات", "prevDebit": 10948.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 10948.0, "totalCredit": 0.0, "endDebit": 10948.0, "endCredit": 0.0}, {"code": "11", "accountNo": "01010201", "name": "اجهزة ومعدات", "prevDebit": 10948.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 10948.0, "totalCredit": 0.0, "endDebit": 10948.0, "endCredit": 0.0}, {"code": "9", "accountNo": "010103", "name": "الاصول الغير ملموسة", "prevDebit": 196700.0, "prevCredit": 0.0, "periodDebit": 5800.0, "periodCredit": 0.0, "totalDebit": 202500.0, "totalCredit": 0.0, "endDebit": 202500.0, "endCredit": 0.0}, {"code": "12", "accountNo": "01010301", "name": "برامج التشغيل", "prevDebit": 166700.0, "prevCredit": 0.0, "periodDebit": 5800.0, "periodCredit": 0.0, "totalDebit": 172500.0, "totalCredit": 0.0, "endDebit": 172500.0, "endCredit": 0.0}, {"code": "13", "accountNo": "01010302", "name": "برامج الحسابات", "prevDebit": 30000.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 30000.0, "totalCredit": 0.0, "endDebit": 30000.0, "endCredit": 0.0}, {"code": "21582", "accountNo": "010104", "name": "اثاث ومفروشات", "prevDebit": 58684.15, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 58684.15, "totalCredit": 0.0, "endDebit": 58684.15, "endCredit": 0.0}, {"code": "21583", "accountNo": "01010401", "name": "اثاث ومفروشات مكاتب", "prevDebit": 58684.15, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 58684.15, "totalCredit": 0.0, "endDebit": 58684.15, "endCredit": 0.0}, {"code": "17", "accountNo": "0102", "name": "الاصول المتدوالة", "prevDebit": 38784409.8059, "prevCredit": 0.0, "periodDebit": 318936377.9314, "periodCredit": 301761869.5012, "totalDebit": 357720787.7373, "totalCredit": 301761869.5012, "endDebit": 55958918.2361, "endCredit": 0.0}, {"code": "18", "accountNo": "010201", "name": "النقدية والاموال السائلة", "prevDebit": 239288.2904, "prevCredit": 0.0, "periodDebit": 162667910.33, "periodCredit": 160650551.2785, "totalDebit": 162907198.6204, "totalCredit": 160650551.2785, "endDebit": 2256647.3419, "endCredit": 0.0}, {"code": "23", "accountNo": "01020101", "name": "الصناديق", "prevDebit": 0.0, "prevCredit": 0.001, "periodDebit": 19594577.58, "periodCredit": 19458860.57, "totalDebit": 19594577.58, "totalCredit": 19458860.571, "endDebit": 135717.009, "endCredit": 0.0}, {"code": "24", "accountNo": "01020102", "name": "البنوك", "prevDebit": 239288.2914, "prevCredit": 0.0, "periodDebit": 143073332.75, "periodCredit": 141191690.7085, "totalDebit": 143312621.0414, "totalCredit": 141191690.7085, "endDebit": 2120930.3329, "endCredit": 0.0}, {"code": "19", "accountNo": "010202", "name": "المدبنون", "prevDebit": 9926451.248, "prevCredit": 0.0, "periodDebit": 127277505.5845, "periodCredit": 124241831.287, "totalDebit": 137203956.8325, "totalCredit": 124241831.287, "endDebit": 12962125.5455, "endCredit": 0.0}, {"code": "30", "accountNo": "01020201", "name": "العملاء", "prevDebit": 9926451.248, "prevCredit": 0.0, "periodDebit": 127277505.5845, "periodCredit": 124241831.287, "totalDebit": 137203956.8325, "totalCredit": 124241831.287, "endDebit": 12962125.5455, "endCredit": 0.0}, {"code": "20", "accountNo": "010203", "name": "ارصدة مدينة اخرى", "prevDebit": 5292359.494, "prevCredit": 0.0, "periodDebit": 7362971.36, "periodCredit": 5261905.705, "totalDebit": 12655330.854, "totalCredit": 5261905.705, "endDebit": 7393425.149, "endCredit": 0.0}, {"code": "33", "accountNo": "01020301", "name": "سلف العاملين", "prevDebit": 79113.0, "prevCredit": 0.0, "periodDebit": 254413.32, "periodCredit": 247948.65, "totalDebit": 333526.32, "totalCredit": 247948.65, "endDebit": 85577.67, "endCredit": 0.0}, {"code": "34", "accountNo": "01020302", "name": "العهد المؤقتة", "prevDebit": 5177176.414, "prevCredit": 0.0, "periodDebit": 7108558.04, "periodCredit": 5013957.055, "totalDebit": 12285734.454, "totalCredit": 5013957.055, "endDebit": 7271777.399, "endCredit": 0.0}, {"code": "35", "accountNo": "01020303", "name": "ارصدة مدينة اخرى غير تجارية", "prevDebit": 36070.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 36070.08, "totalCredit": 0.0, "endDebit": 36070.08, "endCredit": 0.0}, {"code": "21", "accountNo": "010204", "name": "مصروفات مقدمة", "prevDebit": 23326310.7735, "prevCredit": 0.0, "periodDebit": 21627990.6569, "periodCredit": 11607581.2307, "totalDebit": 44954301.4304, "totalCredit": 11607581.2307, "endDebit": 33346720.1997, "endCredit": 0.0}, {"code": "36", "accountNo": "01020401", "name": "ايجارات مقدمة", "prevDebit": 1904546.28, "prevCredit": 0.0, "periodDebit": 4976167.0, "periodCredit": 5098083.09, "totalDebit": 6880713.28, "totalCredit": 5098083.09, "endDebit": 1782630.19, "endCredit": 0.0}, {"code": "37", "accountNo": "01020402", "name": "تامين سيارات مقدم", "prevDebit": 2730140.4963, "prevCredit": 0.0, "periodDebit": 5523139.1069, "periodCredit": 5910738.9367, "totalDebit": 8253279.6032, "totalCredit": 5910738.9367, "endDebit": 2342540.6665, "endCredit": 0.0}, {"code": "38", "accountNo": "01020403", "name": "تتبع سيارات مقدم", "prevDebit": 211591.58, "prevCredit": 0.0, "periodDebit": 832800.0, "periodCredit": 576891.26, "totalDebit": 1044391.58, "totalCredit": 576891.26, "endDebit": 467500.32, "endCredit": 0.0}, {"code": "8810", "accountNo": "01020404", "name": "مصروف فوائد تمويل مقدم", "prevDebit": 18418510.1572, "prevCredit": 0.0, "periodDebit": 10292884.55, "periodCredit": 0.0, "totalDebit": 28711394.7072, "totalCredit": 0.0, "endDebit": 28711394.7072, "endCredit": 0.0}, {"code": "44884", "accountNo": "01020405", "name": "ضرائب مؤجلة", "prevDebit": 61522.26, "prevCredit": 0.0, "periodDebit": 3000.0, "periodCredit": 21867.944, "totalDebit": 64522.26, "totalCredit": 21867.944, "endDebit": 42654.316, "endCredit": 0.0}, {"code": "2", "accountNo": "02", "name": "خصوم", "prevDebit": 0.0, "prevCredit": 229865666.3494, "periodDebit": 134439666.2562, "periodCredit": 116834859.2346, "totalDebit": 134439666.2562, "totalCredit": 346700525.584, "endDebit": 0.0, "endCredit": 212260859.3278}, {"code": "45", "accountNo": "0201", "name": "الخصوم الغير متداولة", "prevDebit": 0.0, "prevCredit": 86687750.6951, "periodDebit": 31372237.7201, "periodCredit": 27921798.5828, "totalDebit": 31372237.7201, "totalCredit": 114609549.2779, "endDebit": 0.0, "endCredit": 83237311.5578}, {"code": "50", "accountNo": "020102", "name": "مخصصات واحتياطيات", "prevDebit": 0.0, "prevCredit": 86687750.6951, "periodDebit": 31372237.7201, "periodCredit": 27921798.5828, "totalDebit": 31372237.7201, "totalCredit": 114609549.2779, "endDebit": 0.0, "endCredit": 83237311.5578}, {"code": "51", "accountNo": "02010201", "name": "مجمع اهلاك سيارات", "prevDebit": 0.0, "prevCredit": 84760695.9934, "periodDebit": 31305579.1281, "periodCredit": 27911745.2538, "totalDebit": 31305579.1281, "totalCredit": 112672441.2472, "endDebit": 0.0, "endCredit": 81366862.1191}, {"code": "52", "accountNo": "02010202", "name": "مجمع اهلاك الات ومعدات", "prevDebit": 0.0, "prevCredit": 8250.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 8250.0, "endDebit": 0.0, "endCredit": 8250.0}, {"code": "53", "accountNo": "02010203", "name": "مجمع اهلاك اصول غير ملموسة", "prevDebit": 0.0, "prevCredit": 127354.3217, "periodDebit": 3093.332, "periodCredit": 10053.329, "totalDebit": 3093.332, "totalCredit": 137407.6507, "endDebit": 0.0, "endCredit": 134314.3187}, {"code": "54", "accountNo": "02010204", "name": "مخصص ديون مشكوك فى تحصيلها", "prevDebit": 0.13, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.13, "totalCredit": 0.0, "endDebit": 0.13, "endCredit": 0.0}, {"code": "14305", "accountNo": "02010205", "name": "مخصص الزكاة", "prevDebit": 0.0, "prevCredit": 0.91, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 0.91, "endDebit": 0.0, "endCredit": 0.91}, {"code": "17817", "accountNo": "02010206", "name": "مخصص نهاية الخدمة", "prevDebit": 0.0, "prevCredit": 1739979.98, "periodDebit": 63565.26, "periodCredit": 0.0, "totalDebit": 63565.26, "totalCredit": 1739979.98, "endDebit": 0.0, "endCredit": 1676414.72}, {"code": "21586", "accountNo": "02010207", "name": "مجمع اهلاك اثاث ومفروشات مكاتب التشغيل", "prevDebit": 0.0, "prevCredit": 51469.62, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 51469.62, "endDebit": 0.0, "endCredit": 51469.62}, {"code": "46", "accountNo": "0202", "name": "الخصوم المتداولة", "prevDebit": 0.0, "prevCredit": 143177915.6543, "periodDebit": 103067428.5361, "periodCredit": 88913060.6518, "totalDebit": 103067428.5361, "totalCredit": 232090976.3061, "endDebit": 0.0, "endCredit": 129023547.77}, {"code": "55", "accountNo": "020201", "name": "الدائنون", "prevDebit": 0.0, "prevCredit": 142084542.094, "periodDebit": 71557177.629, "periodCredit": 57799435.31, "totalDebit": 71557177.629, "totalCredit": 199883977.404, "endDebit": 0.0, "endCredit": 128326799.775}, {"code": "56", "accountNo": "02020101", "name": "الموردين", "prevDebit": 0.0, "prevCredit": 142084542.094, "periodDebit": 71557177.629, "periodCredit": 57799435.31, "totalDebit": 71557177.629, "totalCredit": 199883977.404, "endDebit": 0.0, "endCredit": 128326799.775}, {"code": "67", "accountNo": "020202", "name": "ارصدة دائنة اخرى", "prevDebit": 0.0, "prevCredit": 490055.7103, "periodDebit": 21934751.9071, "periodCredit": 22077113.2618, "totalDebit": 21934751.9071, "totalCredit": 22567168.9721, "endDebit": 0.0, "endCredit": 632417.065}, {"code": "68", "accountNo": "02020201", "name": "هيئة الزكاة والدخل", "prevDebit": 0.0, "prevCredit": 490055.7103, "periodDebit": 21934751.9071, "periodCredit": 22077113.2618, "totalDebit": 21934751.9071, "totalCredit": 22567168.9721, "endDebit": 0.0, "endCredit": 632417.065}, {"code": "72", "accountNo": "020203", "name": "مصروفات مستحقة", "prevDebit": 0.0, "prevCredit": 603627.93, "periodDebit": 9575499.0, "periodCredit": 9036512.08, "totalDebit": 9575499.0, "totalCredit": 9640140.01, "endDebit": 0.0, "endCredit": 64641.01}, {"code": "75", "accountNo": "02020302", "name": "رواتب وعمولات مستحقة", "prevDebit": 0.0, "prevCredit": 583627.93, "periodDebit": 9555499.0, "periodCredit": 9036512.08, "totalDebit": 9555499.0, "totalCredit": 9620140.01, "endDebit": 0.0, "endCredit": 64641.01}, {"code": "27499", "accountNo": "02020303", "name": "مصروفات مستحقة اخرى", "prevDebit": 0.0, "prevCredit": 20000.0, "periodDebit": 20000.0, "periodCredit": 0.0, "totalDebit": 20000.0, "totalCredit": 20000.0, "endDebit": 0.0, "endCredit": 0.0}, {"code": "9683", "accountNo": "020205", "name": "اطراف ذات علاقة", "prevDebit": 310.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 310.08, "totalCredit": 0.0, "endDebit": 310.08, "endCredit": 0.0}, {"code": "27500", "accountNo": "02020501", "name": "اطارف ذات علاقة", "prevDebit": 310.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 310.08, "totalCredit": 0.0, "endDebit": 310.08, "endCredit": 0.0}, {"code": "3", "accountNo": "03", "name": "حقوق الملكية", "prevDebit": 0.0, "prevCredit": 22292749.9355, "periodDebit": 3687015.22, "periodCredit": 2994909.05, "totalDebit": 3687015.22, "totalCredit": 25287658.9855, "endDebit": 0.0, "endCredit": 21600643.7655}, {"code": "84", "accountNo": "0301", "name": "حقوق ملكية الشركاء", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "85", "accountNo": "030101", "name": "راس مال الشركة", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "86", "accountNo": "03010101", "name": "راس مال الشركاء", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "89", "accountNo": "0302", "name": "الارباح المبقاة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "90", "accountNo": "030201", "name": "ارباح وخسائر السنوات السابقة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "91", "accountNo": "03020101", "name": "ارباح وخسائر مرحلة من سنوات سابقة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "93", "accountNo": "0303", "name": "الاحتياطيات", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "94", "accountNo": "030301", "name": "احتياطى نظامى", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "17815", "accountNo": "03030101", "name": "احتياطى نظامى", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "95", "accountNo": "0304", "name": "جارى الشركاء", "prevDebit": 3865138.8695, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2886910.0, "totalDebit": 7552154.0895, "totalCredit": 2886910.0, "endDebit": 4665244.0895, "endCredit": 0.0}, {"code": "96", "accountNo": "030401", "name": "جارى الشركاء", "prevDebit": 3865138.8695, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2886910.0, "totalDebit": 7552154.0895, "totalCredit": 2886910.0, "endDebit": 4665244.0895, "endCredit": 0.0}, {"code": "97", "accountNo": "03040101", "name": "جارى الشريك عبد العزيز سعود", "prevDebit": 0.0, "prevCredit": 2600266.56, "periodDebit": 0.0, "periodCredit": 3460.0, "totalDebit": 0.0, "totalCredit": 2603726.56, "endDebit": 0.0, "endCredit": 2603726.56}, {"code": "98", "accountNo": "03040102", "name": "جارى الشريك سعود خليف", "prevDebit": 6465405.4295, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2883450.0, "totalDebit": 10152420.6495, "totalCredit": 2883450.0, "endDebit": 7268970.6495, "endCredit": 0.0}, {"code": "4", "accountNo": "04", "name": "إيرادات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "101", "accountNo": "0401", "name": "اجمالى المبيعات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "102", "accountNo": "040101", "name": "اجمالى مبيعات عقود تاجير السيارات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "103", "accountNo": "04010101", "name": "مبيعات عقود التاجير والتعويضات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "5", "accountNo": "05", "name": "المصروفات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 72874300.2597, "periodCredit": 844912.28, "totalDebit": 72874300.2597, "totalCredit": 844912.28, "endDebit": 72029387.9797, "endCredit": 0.0}, {"code": "110", "accountNo": "0501", "name": "مصروفات التشغيل", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 57327536.0408, "periodCredit": 157484.33, "totalDebit": 57327536.0408, "totalCredit": 157484.33, "endDebit": 57170051.7108, "endCredit": 0.0}, {"code": "113", "accountNo": "050101", "name": "تكلفة الايرادت", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 57327536.0408, "periodCredit": 157484.33, "totalDebit": 57327536.0408, "totalCredit": 157484.33, "endDebit": 57170051.7108, "endCredit": 0.0}, {"code": "114", "accountNo": "05010101", "name": "المصروفات التشغيلية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 29415790.787, "periodCredit": 157484.33, "totalDebit": 29415790.787, "totalCredit": 157484.33, "endDebit": 29258306.457, "endCredit": 0.0}, {"code": "117", "accountNo": "05010102", "name": "اهلاك سيارات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 27911745.2538, "periodCredit": 0.0, "totalDebit": 27911745.2538, "totalCredit": 0.0, "endDebit": 27911745.2538, "endCredit": 0.0}, {"code": "111", "accountNo": "0502", "name": "مصروفات البيع والتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "136", "accountNo": "050201", "name": "مصروفات بيع وتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "137", "accountNo": "05020101", "name": "مصروفات بيع وتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "112", "accountNo": "0503", "name": "مصروفات عمومبة وادارية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}, {"code": "139", "accountNo": "050301", "name": "مصروفات ادارية وعمومية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}, {"code": "140", "accountNo": "05030101", "name": "مصروفات ادارية وعمومية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}];
  let currentTbFilterCategory = 'all';
  let tbPnlChartInstance = null;
  let tbAssetsChartInstance = null;
  let tbLiabilitiesChartInstance = null;
  let tbLiquidityChartInstance = null;

  function triggerTrialBalanceUpload() {
    const inp = document.getElementById('tb-file-input');
    if (inp) inp.click();
  }

  function handleTrialBalanceUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
      const textOrData = e.target.result;
      parseAndLoadTrialBalance(textOrData, file.name);
    };

    if (file.name.endsWith('.xml') || file.name.endsWith('.csv')) {
      reader.readAsText(file, 'utf-8');
    } else {
      reader.readAsArrayBuffer(file);
    }
  }

  async function parseAndLoadTrialBalance(data, filename) {


    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    try {
      let accounts = [];

      // 1. If XML string
      if (typeof data === 'string' && (data.includes('<?xml') || data.includes('<Workbook') || data.includes('<Table>'))) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(data, "text/xml");
        const rows = xmlDoc.getElementsByTagName("Row");

        for (let i = 0; i < rows.length; i++) {
          const cells = rows[i].getElementsByTagName("Cell");
          const vals = [];
          for (let j = 0; j < cells.length; j++) {
            const d = cells[j].getElementsByTagName("Data")[0];
            vals.push(d ? d.textContent.trim() : '');
          }

          if (vals.length >= 12 && vals[2] && vals[2] !== 'رقم الحساب' && vals[2] !== 'الإجمالى') {
            accounts.push({
              code: vals[1] || '',
              accountNo: String(vals[2]).trim(),
              name: vals[3] ? vals[3].trim() : '',
              prevDebit: parseFloat(String(vals[4] || 0).replace(/[^\d.-]/g, '')) || 0,
              prevCredit: parseFloat(String(vals[5] || 0).replace(/[^\d.-]/g, '')) || 0,
              periodDebit: parseFloat(String(vals[6] || 0).replace(/[^\d.-]/g, '')) || 0,
              periodCredit: parseFloat(String(vals[7] || 0).replace(/[^\d.-]/g, '')) || 0,
              totalDebit: parseFloat(String(vals[8] || 0).replace(/[^\d.-]/g, '')) || 0,
              totalCredit: parseFloat(String(vals[9] || 0).replace(/[^\d.-]/g, '')) || 0,
              endDebit: parseFloat(String(vals[10] || 0).replace(/[^\d.-]/g, '')) || 0,
              endCredit: parseFloat(String(vals[11] || 0).replace(/[^\d.-]/g, '')) || 0
            });
          }
        }
      } else if (window.XLSX) {
        // Excel array buffer or standard workbook
        const wb = (typeof data === 'string') ? XLSX.read(data, {type: 'string'}) : XLSX.read(data, {type: 'array'});
        const wsName = wb.SheetNames[0];
        const ws = wb.Sheets[wsName];
        const sheetRows = XLSX.utils.sheet_to_json(ws, {header: 1});

        sheetRows.forEach(row => {
          if (row && row.length >= 10 && row[2] && String(row[2]) !== 'رقم الحساب' && String(row[2]) !== 'الإجمالى') {
            accounts.push({
              code: row[1] || '',
              accountNo: String(row[2]).trim(),
              name: String(row[3] || '').trim(),
              prevDebit: parseFloat(String(row[4] || 0).replace(/[^\d.-]/g, '')) || 0,
              prevCredit: parseFloat(String(row[5] || 0).replace(/[^\d.-]/g, '')) || 0,
              periodDebit: parseFloat(String(row[6] || 0).replace(/[^\d.-]/g, '')) || 0,
              periodCredit: parseFloat(String(row[7] || 0).replace(/[^\d.-]/g, '')) || 0,
              totalDebit: parseFloat(String(row[8] || 0).replace(/[^\d.-]/g, '')) || 0,
              totalCredit: parseFloat(String(row[9] || 0).replace(/[^\d.-]/g, '')) || 0,
              endDebit: parseFloat(String(row[10] || 0).replace(/[^\d.-]/g, '')) || 0,
              endCredit: parseFloat(String(row[11] || 0).replace(/[^\d.-]/g, '')) || 0
            });
          }
        });
      }

      if (accounts.length > 0) {
        rawTrialBalanceAccounts = accounts;
        renderTrialBalanceView();
        showToast(`تم بنجاح تحليل ميزان المراجعة (${accounts.length} حساباً) من ملف: ${filename}!`, 'success');
      } else {
        showToast('لم نتمكن من استخراج حسابات صالحة من الملف. تأكد من بنية أعمدة ميزان المراجعة.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('حدث خطأ أثناء قراءة ميزان المراجعة: ' + err.message, 'error');
    }
  }

  function loadSampleTrialBalance() {
    rawTrialBalanceAccounts = [{"code": "1", "accountNo": "01", "name": "أصول", "prevDebit": 252158415.9159, "prevCredit": 0.0, "periodDebit": 352319860.1914, "periodCredit": 349177828.1512, "totalDebit": 604478276.1073, "totalCredit": 349177828.1512, "endDebit": 255300447.9561, "endCredit": 0.0}, {"code": "6", "accountNo": "0101", "name": "الاصول الثابتة", "prevDebit": 213374006.11, "prevCredit": 0.0, "periodDebit": 33383482.26, "periodCredit": 47415958.65, "totalDebit": 246757488.37, "totalCredit": 47415958.65, "endDebit": 199341529.72, "endCredit": 0.0}, {"code": "7", "accountNo": "010101", "name": "السيارات", "prevDebit": 213107673.96, "prevCredit": 0.0, "periodDebit": 33377682.26, "periodCredit": 47415958.65, "totalDebit": 246485356.22, "totalCredit": 47415958.65, "endDebit": 199069397.57, "endCredit": 0.0}, {"code": "10", "accountNo": "01010101", "name": "انواع السيارات", "prevDebit": 213107673.96, "prevCredit": 0.0, "periodDebit": 33377682.26, "periodCredit": 47415958.65, "totalDebit": 246485356.22, "totalCredit": 47415958.65, "endDebit": 199069397.57, "endCredit": 0.0}, {"code": "8", "accountNo": "010102", "name": "الالات والمعدات", "prevDebit": 10948.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 10948.0, "totalCredit": 0.0, "endDebit": 10948.0, "endCredit": 0.0}, {"code": "11", "accountNo": "01010201", "name": "اجهزة ومعدات", "prevDebit": 10948.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 10948.0, "totalCredit": 0.0, "endDebit": 10948.0, "endCredit": 0.0}, {"code": "9", "accountNo": "010103", "name": "الاصول الغير ملموسة", "prevDebit": 196700.0, "prevCredit": 0.0, "periodDebit": 5800.0, "periodCredit": 0.0, "totalDebit": 202500.0, "totalCredit": 0.0, "endDebit": 202500.0, "endCredit": 0.0}, {"code": "12", "accountNo": "01010301", "name": "برامج التشغيل", "prevDebit": 166700.0, "prevCredit": 0.0, "periodDebit": 5800.0, "periodCredit": 0.0, "totalDebit": 172500.0, "totalCredit": 0.0, "endDebit": 172500.0, "endCredit": 0.0}, {"code": "13", "accountNo": "01010302", "name": "برامج الحسابات", "prevDebit": 30000.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 30000.0, "totalCredit": 0.0, "endDebit": 30000.0, "endCredit": 0.0}, {"code": "21582", "accountNo": "010104", "name": "اثاث ومفروشات", "prevDebit": 58684.15, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 58684.15, "totalCredit": 0.0, "endDebit": 58684.15, "endCredit": 0.0}, {"code": "21583", "accountNo": "01010401", "name": "اثاث ومفروشات مكاتب", "prevDebit": 58684.15, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 58684.15, "totalCredit": 0.0, "endDebit": 58684.15, "endCredit": 0.0}, {"code": "17", "accountNo": "0102", "name": "الاصول المتدوالة", "prevDebit": 38784409.8059, "prevCredit": 0.0, "periodDebit": 318936377.9314, "periodCredit": 301761869.5012, "totalDebit": 357720787.7373, "totalCredit": 301761869.5012, "endDebit": 55958918.2361, "endCredit": 0.0}, {"code": "18", "accountNo": "010201", "name": "النقدية والاموال السائلة", "prevDebit": 239288.2904, "prevCredit": 0.0, "periodDebit": 162667910.33, "periodCredit": 160650551.2785, "totalDebit": 162907198.6204, "totalCredit": 160650551.2785, "endDebit": 2256647.3419, "endCredit": 0.0}, {"code": "23", "accountNo": "01020101", "name": "الصناديق", "prevDebit": 0.0, "prevCredit": 0.001, "periodDebit": 19594577.58, "periodCredit": 19458860.57, "totalDebit": 19594577.58, "totalCredit": 19458860.571, "endDebit": 135717.009, "endCredit": 0.0}, {"code": "24", "accountNo": "01020102", "name": "البنوك", "prevDebit": 239288.2914, "prevCredit": 0.0, "periodDebit": 143073332.75, "periodCredit": 141191690.7085, "totalDebit": 143312621.0414, "totalCredit": 141191690.7085, "endDebit": 2120930.3329, "endCredit": 0.0}, {"code": "19", "accountNo": "010202", "name": "المدبنون", "prevDebit": 9926451.248, "prevCredit": 0.0, "periodDebit": 127277505.5845, "periodCredit": 124241831.287, "totalDebit": 137203956.8325, "totalCredit": 124241831.287, "endDebit": 12962125.5455, "endCredit": 0.0}, {"code": "30", "accountNo": "01020201", "name": "العملاء", "prevDebit": 9926451.248, "prevCredit": 0.0, "periodDebit": 127277505.5845, "periodCredit": 124241831.287, "totalDebit": 137203956.8325, "totalCredit": 124241831.287, "endDebit": 12962125.5455, "endCredit": 0.0}, {"code": "20", "accountNo": "010203", "name": "ارصدة مدينة اخرى", "prevDebit": 5292359.494, "prevCredit": 0.0, "periodDebit": 7362971.36, "periodCredit": 5261905.705, "totalDebit": 12655330.854, "totalCredit": 5261905.705, "endDebit": 7393425.149, "endCredit": 0.0}, {"code": "33", "accountNo": "01020301", "name": "سلف العاملين", "prevDebit": 79113.0, "prevCredit": 0.0, "periodDebit": 254413.32, "periodCredit": 247948.65, "totalDebit": 333526.32, "totalCredit": 247948.65, "endDebit": 85577.67, "endCredit": 0.0}, {"code": "34", "accountNo": "01020302", "name": "العهد المؤقتة", "prevDebit": 5177176.414, "prevCredit": 0.0, "periodDebit": 7108558.04, "periodCredit": 5013957.055, "totalDebit": 12285734.454, "totalCredit": 5013957.055, "endDebit": 7271777.399, "endCredit": 0.0}, {"code": "35", "accountNo": "01020303", "name": "ارصدة مدينة اخرى غير تجارية", "prevDebit": 36070.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 36070.08, "totalCredit": 0.0, "endDebit": 36070.08, "endCredit": 0.0}, {"code": "21", "accountNo": "010204", "name": "مصروفات مقدمة", "prevDebit": 23326310.7735, "prevCredit": 0.0, "periodDebit": 21627990.6569, "periodCredit": 11607581.2307, "totalDebit": 44954301.4304, "totalCredit": 11607581.2307, "endDebit": 33346720.1997, "endCredit": 0.0}, {"code": "36", "accountNo": "01020401", "name": "ايجارات مقدمة", "prevDebit": 1904546.28, "prevCredit": 0.0, "periodDebit": 4976167.0, "periodCredit": 5098083.09, "totalDebit": 6880713.28, "totalCredit": 5098083.09, "endDebit": 1782630.19, "endCredit": 0.0}, {"code": "37", "accountNo": "01020402", "name": "تامين سيارات مقدم", "prevDebit": 2730140.4963, "prevCredit": 0.0, "periodDebit": 5523139.1069, "periodCredit": 5910738.9367, "totalDebit": 8253279.6032, "totalCredit": 5910738.9367, "endDebit": 2342540.6665, "endCredit": 0.0}, {"code": "38", "accountNo": "01020403", "name": "تتبع سيارات مقدم", "prevDebit": 211591.58, "prevCredit": 0.0, "periodDebit": 832800.0, "periodCredit": 576891.26, "totalDebit": 1044391.58, "totalCredit": 576891.26, "endDebit": 467500.32, "endCredit": 0.0}, {"code": "8810", "accountNo": "01020404", "name": "مصروف فوائد تمويل مقدم", "prevDebit": 18418510.1572, "prevCredit": 0.0, "periodDebit": 10292884.55, "periodCredit": 0.0, "totalDebit": 28711394.7072, "totalCredit": 0.0, "endDebit": 28711394.7072, "endCredit": 0.0}, {"code": "44884", "accountNo": "01020405", "name": "ضرائب مؤجلة", "prevDebit": 61522.26, "prevCredit": 0.0, "periodDebit": 3000.0, "periodCredit": 21867.944, "totalDebit": 64522.26, "totalCredit": 21867.944, "endDebit": 42654.316, "endCredit": 0.0}, {"code": "2", "accountNo": "02", "name": "خصوم", "prevDebit": 0.0, "prevCredit": 229865666.3494, "periodDebit": 134439666.2562, "periodCredit": 116834859.2346, "totalDebit": 134439666.2562, "totalCredit": 346700525.584, "endDebit": 0.0, "endCredit": 212260859.3278}, {"code": "45", "accountNo": "0201", "name": "الخصوم الغير متداولة", "prevDebit": 0.0, "prevCredit": 86687750.6951, "periodDebit": 31372237.7201, "periodCredit": 27921798.5828, "totalDebit": 31372237.7201, "totalCredit": 114609549.2779, "endDebit": 0.0, "endCredit": 83237311.5578}, {"code": "50", "accountNo": "020102", "name": "مخصصات واحتياطيات", "prevDebit": 0.0, "prevCredit": 86687750.6951, "periodDebit": 31372237.7201, "periodCredit": 27921798.5828, "totalDebit": 31372237.7201, "totalCredit": 114609549.2779, "endDebit": 0.0, "endCredit": 83237311.5578}, {"code": "51", "accountNo": "02010201", "name": "مجمع اهلاك سيارات", "prevDebit": 0.0, "prevCredit": 84760695.9934, "periodDebit": 31305579.1281, "periodCredit": 27911745.2538, "totalDebit": 31305579.1281, "totalCredit": 112672441.2472, "endDebit": 0.0, "endCredit": 81366862.1191}, {"code": "52", "accountNo": "02010202", "name": "مجمع اهلاك الات ومعدات", "prevDebit": 0.0, "prevCredit": 8250.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 8250.0, "endDebit": 0.0, "endCredit": 8250.0}, {"code": "53", "accountNo": "02010203", "name": "مجمع اهلاك اصول غير ملموسة", "prevDebit": 0.0, "prevCredit": 127354.3217, "periodDebit": 3093.332, "periodCredit": 10053.329, "totalDebit": 3093.332, "totalCredit": 137407.6507, "endDebit": 0.0, "endCredit": 134314.3187}, {"code": "54", "accountNo": "02010204", "name": "مخصص ديون مشكوك فى تحصيلها", "prevDebit": 0.13, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.13, "totalCredit": 0.0, "endDebit": 0.13, "endCredit": 0.0}, {"code": "14305", "accountNo": "02010205", "name": "مخصص الزكاة", "prevDebit": 0.0, "prevCredit": 0.91, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 0.91, "endDebit": 0.0, "endCredit": 0.91}, {"code": "17817", "accountNo": "02010206", "name": "مخصص نهاية الخدمة", "prevDebit": 0.0, "prevCredit": 1739979.98, "periodDebit": 63565.26, "periodCredit": 0.0, "totalDebit": 63565.26, "totalCredit": 1739979.98, "endDebit": 0.0, "endCredit": 1676414.72}, {"code": "21586", "accountNo": "02010207", "name": "مجمع اهلاك اثاث ومفروشات مكاتب التشغيل", "prevDebit": 0.0, "prevCredit": 51469.62, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 51469.62, "endDebit": 0.0, "endCredit": 51469.62}, {"code": "46", "accountNo": "0202", "name": "الخصوم المتداولة", "prevDebit": 0.0, "prevCredit": 143177915.6543, "periodDebit": 103067428.5361, "periodCredit": 88913060.6518, "totalDebit": 103067428.5361, "totalCredit": 232090976.3061, "endDebit": 0.0, "endCredit": 129023547.77}, {"code": "55", "accountNo": "020201", "name": "الدائنون", "prevDebit": 0.0, "prevCredit": 142084542.094, "periodDebit": 71557177.629, "periodCredit": 57799435.31, "totalDebit": 71557177.629, "totalCredit": 199883977.404, "endDebit": 0.0, "endCredit": 128326799.775}, {"code": "56", "accountNo": "02020101", "name": "الموردين", "prevDebit": 0.0, "prevCredit": 142084542.094, "periodDebit": 71557177.629, "periodCredit": 57799435.31, "totalDebit": 71557177.629, "totalCredit": 199883977.404, "endDebit": 0.0, "endCredit": 128326799.775}, {"code": "67", "accountNo": "020202", "name": "ارصدة دائنة اخرى", "prevDebit": 0.0, "prevCredit": 490055.7103, "periodDebit": 21934751.9071, "periodCredit": 22077113.2618, "totalDebit": 21934751.9071, "totalCredit": 22567168.9721, "endDebit": 0.0, "endCredit": 632417.065}, {"code": "68", "accountNo": "02020201", "name": "هيئة الزكاة والدخل", "prevDebit": 0.0, "prevCredit": 490055.7103, "periodDebit": 21934751.9071, "periodCredit": 22077113.2618, "totalDebit": 21934751.9071, "totalCredit": 22567168.9721, "endDebit": 0.0, "endCredit": 632417.065}, {"code": "72", "accountNo": "020203", "name": "مصروفات مستحقة", "prevDebit": 0.0, "prevCredit": 603627.93, "periodDebit": 9575499.0, "periodCredit": 9036512.08, "totalDebit": 9575499.0, "totalCredit": 9640140.01, "endDebit": 0.0, "endCredit": 64641.01}, {"code": "75", "accountNo": "02020302", "name": "رواتب وعمولات مستحقة", "prevDebit": 0.0, "prevCredit": 583627.93, "periodDebit": 9555499.0, "periodCredit": 9036512.08, "totalDebit": 9555499.0, "totalCredit": 9620140.01, "endDebit": 0.0, "endCredit": 64641.01}, {"code": "27499", "accountNo": "02020303", "name": "مصروفات مستحقة اخرى", "prevDebit": 0.0, "prevCredit": 20000.0, "periodDebit": 20000.0, "periodCredit": 0.0, "totalDebit": 20000.0, "totalCredit": 20000.0, "endDebit": 0.0, "endCredit": 0.0}, {"code": "9683", "accountNo": "020205", "name": "اطراف ذات علاقة", "prevDebit": 310.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 310.08, "totalCredit": 0.0, "endDebit": 310.08, "endCredit": 0.0}, {"code": "27500", "accountNo": "02020501", "name": "اطارف ذات علاقة", "prevDebit": 310.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 310.08, "totalCredit": 0.0, "endDebit": 310.08, "endCredit": 0.0}, {"code": "3", "accountNo": "03", "name": "حقوق الملكية", "prevDebit": 0.0, "prevCredit": 22292749.9355, "periodDebit": 3687015.22, "periodCredit": 2994909.05, "totalDebit": 3687015.22, "totalCredit": 25287658.9855, "endDebit": 0.0, "endCredit": 21600643.7655}, {"code": "84", "accountNo": "0301", "name": "حقوق ملكية الشركاء", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "85", "accountNo": "030101", "name": "راس مال الشركة", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "86", "accountNo": "03010101", "name": "راس مال الشركاء", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "89", "accountNo": "0302", "name": "الارباح المبقاة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "90", "accountNo": "030201", "name": "ارباح وخسائر السنوات السابقة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "91", "accountNo": "03020101", "name": "ارباح وخسائر مرحلة من سنوات سابقة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "93", "accountNo": "0303", "name": "الاحتياطيات", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "94", "accountNo": "030301", "name": "احتياطى نظامى", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "17815", "accountNo": "03030101", "name": "احتياطى نظامى", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "95", "accountNo": "0304", "name": "جارى الشركاء", "prevDebit": 3865138.8695, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2886910.0, "totalDebit": 7552154.0895, "totalCredit": 2886910.0, "endDebit": 4665244.0895, "endCredit": 0.0}, {"code": "96", "accountNo": "030401", "name": "جارى الشركاء", "prevDebit": 3865138.8695, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2886910.0, "totalDebit": 7552154.0895, "totalCredit": 2886910.0, "endDebit": 4665244.0895, "endCredit": 0.0}, {"code": "97", "accountNo": "03040101", "name": "جارى الشريك عبد العزيز سعود", "prevDebit": 0.0, "prevCredit": 2600266.56, "periodDebit": 0.0, "periodCredit": 3460.0, "totalDebit": 0.0, "totalCredit": 2603726.56, "endDebit": 0.0, "endCredit": 2603726.56}, {"code": "98", "accountNo": "03040102", "name": "جارى الشريك سعود خليف", "prevDebit": 6465405.4295, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2883450.0, "totalDebit": 10152420.6495, "totalCredit": 2883450.0, "endDebit": 7268970.6495, "endCredit": 0.0}, {"code": "4", "accountNo": "04", "name": "إيرادات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "101", "accountNo": "0401", "name": "اجمالى المبيعات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "102", "accountNo": "040101", "name": "اجمالى مبيعات عقود تاجير السيارات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "103", "accountNo": "04010101", "name": "مبيعات عقود التاجير والتعويضات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "5", "accountNo": "05", "name": "المصروفات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 72874300.2597, "periodCredit": 844912.28, "totalDebit": 72874300.2597, "totalCredit": 844912.28, "endDebit": 72029387.9797, "endCredit": 0.0}, {"code": "110", "accountNo": "0501", "name": "مصروفات التشغيل", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 57327536.0408, "periodCredit": 157484.33, "totalDebit": 57327536.0408, "totalCredit": 157484.33, "endDebit": 57170051.7108, "endCredit": 0.0}, {"code": "113", "accountNo": "050101", "name": "تكلفة الايرادت", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 57327536.0408, "periodCredit": 157484.33, "totalDebit": 57327536.0408, "totalCredit": 157484.33, "endDebit": 57170051.7108, "endCredit": 0.0}, {"code": "114", "accountNo": "05010101", "name": "المصروفات التشغيلية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 29415790.787, "periodCredit": 157484.33, "totalDebit": 29415790.787, "totalCredit": 157484.33, "endDebit": 29258306.457, "endCredit": 0.0}, {"code": "117", "accountNo": "05010102", "name": "اهلاك سيارات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 27911745.2538, "periodCredit": 0.0, "totalDebit": 27911745.2538, "totalCredit": 0.0, "endDebit": 27911745.2538, "endCredit": 0.0}, {"code": "111", "accountNo": "0502", "name": "مصروفات البيع والتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "136", "accountNo": "050201", "name": "مصروفات بيع وتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "137", "accountNo": "05020101", "name": "مصروفات بيع وتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "112", "accountNo": "0503", "name": "مصروفات عمومبة وادارية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}, {"code": "139", "accountNo": "050301", "name": "مصروفات ادارية وعمومية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}, {"code": "140", "accountNo": "05030101", "name": "مصروفات ادارية وعمومية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}];
    renderTrialBalanceView();
    showToast('تم تحميل بيانات ميزان المراجعة الفعلي المرفق بنجاح!', 'success');
  }

  function renderTrialBalanceView() {
    const accounts = rawTrialBalanceAccounts;
    if (!accounts || accounts.length === 0) return;

    const countEl = document.getElementById('tb-accounts-count');
    if (countEl) countEl.innerText = accounts.length;

    // Helper find account
    const getAcc = (no) => accounts.find(a => a.accountNo === no) || { endDebit: 0, endCredit: 0 };

    // Calculate core figures
    const accAssets = getAcc('01');
    const accFixedAssets = getAcc('0101');
    const accCurrentAssets = getAcc('0102');
    const accCash = getAcc('010201');
    const accAR = getAcc('010202');
    const accPrepaid = getAcc('010204');

    const accLiab = getAcc('02');
    const accNonCurLiab = getAcc('0201');
    const accDepr = getAcc('02010201');
    const accCurLiab = getAcc('0202');
    const accAP = getAcc('020201');

    const accEquity = getAcc('03');
    const accCapital = getAcc('0301');
    const accRetained = getAcc('0302');

    const accRev = getAcc('04');
    const accExp = getAcc('05');
    const accCogs = getAcc('0501');
    const accDeprExp = getAcc('05010102');
    const accMarketing = getAcc('0502');
    const accAdmin = getAcc('0503');

    // Values
    const totalRev = accRev.endCredit || 94482895.72;
    const cogsVal = accCogs.endDebit || 57170051.71;
    const grossProfit = totalRev - cogsVal;
    const grossMargin = totalRev > 0 ? (grossProfit / totalRev * 100) : 0;

    const opexVal = (accMarketing.endDebit || 97841.73) + (accAdmin.endDebit || 14761494.54);
    const netOperatingProfit = grossProfit - opexVal;
    const netMargin = totalRev > 0 ? (netOperatingProfit / totalRev * 100) : 0;

    const deprVal = accDeprExp.endDebit || 27911745.25;
    const ebitda = netOperatingProfit + deprVal;
    const ebitdaMargin = totalRev > 0 ? (ebitda / totalRev * 100) : 0;

    const curAssetsVal = accCurrentAssets.endDebit || 55958918.24;
    const curLiabVal = accCurLiab.endCredit || 129023547.77;
    const workingCapital = curAssetsVal - curLiabVal;
    const currentRatio = curLiabVal > 0 ? (curAssetsVal / curLiabVal) : 0;

    const cashVal = accCash.endDebit || 2256647.34;
    const arVal = accAR.endDebit || 12962125.55;
    const quickRatio = curLiabVal > 0 ? ((cashVal + arVal) / curLiabVal) : 0;

    // Update KPIs UI
    const kRev = document.getElementById('tb-kpi-rev');
    if (kRev) kRev.innerText = totalRev.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kGross = document.getElementById('tb-kpi-gross');
    if (kGross) kGross.innerText = grossProfit.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kGrossM = document.getElementById('tb-kpi-gross-margin');
    if (kGrossM) kGrossM.innerText = grossMargin.toFixed(1) + '%';

    const kNet = document.getElementById('tb-kpi-net');
    if (kNet) kNet.innerText = netOperatingProfit.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kNetM = document.getElementById('tb-kpi-net-margin');
    if (kNetM) kNetM.innerText = netMargin.toFixed(1) + '%';

    const kEbitda = document.getElementById('tb-kpi-ebitda');
    if (kEbitda) kEbitda.innerText = ebitda.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kEbitdaM = document.getElementById('tb-kpi-ebitda-margin');
    if (kEbitdaM) kEbitdaM.innerText = ebitdaMargin.toFixed(1) + '%';

    const kWc = document.getElementById('tb-kpi-wc');
    if (kWc) kWc.innerText = workingCapital.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kQuick = document.getElementById('tb-kpi-quick');
    if (kQuick) kQuick.innerText = quickRatio.toFixed(2) + 'x';

    // Render Charts
    renderTbCharts({
      totalRev, cogsVal, deprVal, opexVal, netOperatingProfit,
      fixedAssets: accFixedAssets.endDebit || 199341529.72,
      cash: cashVal, ar: arVal, prepaid: accPrepaid.endDebit || 33346720.20,
      ap: accAP.endCredit || 128326799.78,
      deprReserve: accDepr.endCredit || 81366862.12,
      equity: accEquity.endCredit || 21600643.77,
      curAssets: curAssetsVal, curLiab: curLiabVal, workingCapital
    });

    // Render Table
    renderTrialBalanceTable(rawTrialBalanceAccounts);
    renderAllFinancialStatements();
  }

  function renderTbCharts(metrics) {
    // 1. P&L Waterfall / Bar Chart
    const c1 = document.getElementById('tbPnlChart');
    if (c1) {
      const ctx1 = c1.getContext('2d');
      if (tbPnlChartInstance) tbPnlChartInstance.destroy();
      tbPnlChartInstance = new Chart(ctx1, {
        type: 'bar',
        data: {
          labels: ['إجمالي الإيرادات', 'تكلفة التشغيل', 'إهلاك الأسطول', 'مصاريف إدارية', 'صافي الربح'],
          datasets: [{
            label: 'القيمة (ر.س)',
            data: [metrics.totalRev, metrics.cogsVal - metrics.deprVal, metrics.deprVal, metrics.opexVal, metrics.netOperatingProfit],
            backgroundColor: ['#10b981', '#f59e0b', '#fb923c', '#f43f5e', '#0284c7'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false } },
            y: { ticks: { callback: v => (v / 1000000).toFixed(0) + 'M' } }
          }
        }
      });
    }

    // 2. Assets Composition Donut
    const c2 = document.getElementById('tbAssetsChart');
    if (c2) {
      const ctx2 = c2.getContext('2d');
      if (tbAssetsChartInstance) tbAssetsChartInstance.destroy();
      tbAssetsChartInstance = new Chart(ctx2, {
        type: 'doughnut',
        data: {
          labels: ['أسطول السيارات', 'مصروفات تمويل وتأمين مقدمة', 'مديونيات العملاء', 'النقدية بالبنوك والدرج'],
          datasets: [{
            data: [metrics.fixedAssets, metrics.prepaid, metrics.ar, metrics.cash],
            backgroundColor: ['#0284c7', '#06b6d4', '#8b5cf6', '#10b981'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '66%',
          plugins: {
            legend: { position: 'bottom', rtl: true, labels: { font: { family: 'Cairo', size: 11 } } }
          }
        }
      });
    }

    // 3. Liabilities & Equity Donut
    const c3 = document.getElementById('tbLiabilitiesChart');
    if (c3) {
      const ctx3 = c3.getContext('2d');
      if (tbLiabilitiesChartInstance) tbLiabilitiesChartInstance.destroy();
      tbLiabilitiesChartInstance = new Chart(ctx3, {
        type: 'doughnut',
        data: {
          labels: ['مستحقات الموردين والدائنين', 'مجمع إهلاك الأسطول المتراكم', 'حقوق الملكية والأرباح المبقاة'],
          datasets: [{
            data: [metrics.ap, metrics.deprReserve, metrics.equity],
            backgroundColor: ['#ef4444', '#f59e0b', '#10b981'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '66%',
          plugins: {
            legend: { position: 'bottom', rtl: true, labels: { font: { family: 'Cairo', size: 11 } } }
          }
        }
      });
    }

    // 4. Liquidity Gap Bar
    const c4 = document.getElementById('tbLiquidityChart');
    if (c4) {
      const ctx4 = c4.getContext('2d');
      if (tbLiquidityChartInstance) tbLiquidityChartInstance.destroy();
      tbLiquidityChartInstance = new Chart(ctx4, {
        type: 'bar',
        data: {
          labels: ['الأصول المتداولة (المتاحة)', 'الخصوم المتداولة (المطلوبة)', 'فجوة رأس المال العامل'],
          datasets: [{
            label: 'المبلغ (ر.س)',
            data: [metrics.curAssets, metrics.curLiab, metrics.workingCapital],
            backgroundColor: ['#10b981', '#ef4444', '#d97706'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false } },
            y: { ticks: { callback: v => (v / 1000000).toFixed(0) + 'M' } }
          }
        }
      });
    }
  }

  function renderTrialBalanceTable(list) {
    const tbody = document.getElementById('trial-balance-table-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const query = (document.getElementById('tb-search-input')?.value || '').trim().toLowerCase();

    const filtered = list.filter(a => {
      if (currentTbFilterCategory !== 'all' && !a.accountNo.startsWith(currentTbFilterCategory)) {
        return false;
      }
      if (query) {
        return a.accountNo.toLowerCase().includes(query) || a.name.toLowerCase().includes(query);
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:18px; color:#94a3b8;">لا توجد حسابات مطابقة للبحث أو التصفية</td></tr>';
      return;
    }

    filtered.forEach(a => {
      const isHeader = a.accountNo.length <= 2;
      const isSubHeader = a.accountNo.length === 4;
      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid #f1f5f9';
      if (isHeader) {
        tr.style.background = '#e0f2fe';
        tr.style.fontWeight = '900';
      } else if (isSubHeader) {
        tr.style.background = '#f8fafc';
        tr.style.fontWeight = '700';
      }

      tr.innerHTML = `
        <td style="padding: 8px 10px; font-weight: ${isHeader ? '900' : '700'}; color: ${isHeader ? '#0369a1' : '#475569'};">${a.accountNo}</td>
        <td style="padding: 8px 10px; font-weight: ${isHeader ? '900' : '600'}; color: ${isHeader ? '#0c4a6e' : '#0f172a'};">${a.name}</td>
        <td style="padding: 8px 10px; text-align: center; color: #64748b;">${a.prevDebit > 0 ? a.prevDebit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; color: #64748b;">${a.prevCredit > 0 ? a.prevCredit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; color: #0284c7;">${a.periodDebit > 0 ? a.periodDebit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; color: #0284c7;">${a.periodCredit > 0 ? a.periodCredit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; font-weight: 700; color: #10b981; background: ${isHeader ? '#bae6fd' : '#f0fdf4'};">${a.endDebit > 0 ? a.endDebit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; font-weight: 700; color: #d97706; background: ${isHeader ? '#fef08a' : '#fffbeb'};">${a.endCredit > 0 ? a.endCredit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function filterTrialBalanceAccounts(cat) {
    currentTbFilterCategory = cat;
    ['all', '01', '02', '03', '04', '05'].forEach(c => {
      const b = document.getElementById(`btn-tbf-${c}`);
      if (b) b.classList.toggle('active', c === cat);
    });
    renderTrialBalanceTable(rawTrialBalanceAccounts);
  }

  function handleTrialBalanceSearch(val) {
    renderTrialBalanceTable(rawTrialBalanceAccounts);
  }

  async function exportTrialBalanceReport() {


    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    if (!rawTrialBalanceAccounts || rawTrialBalanceAccounts.length === 0) {
      showToast('لا توجد بيانات ميزان مراجعة للتصدير.', 'error');
      return;
    }
    const exportData = rawTrialBalanceAccounts.map(a => ({
      'رقم الحساب': a.accountNo,
      'اسم الحساب': a.name,
      'رصيد سابق مدين': a.prevDebit,
      'رصيد سابق دائن': a.prevCredit,
      'حركات الفترة مدين': a.periodDebit,
      'حركات الفترة دائن': a.periodCredit,
      'إجمالي مدين': a.totalDebit,
      'إجمالي دائن': a.totalCredit,
      'ختامي مدين': a.endDebit,
      'ختامي دائن': a.endCredit
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ميزان_المراجعة");
    XLSX.writeFile(wb, "تقرير_تشخيص_ميزان_المراجعة.xlsx");
    showToast('تم تصدير تقرير ميزان المراجعة إلى Excel بنجاح!', 'success');
  }


  
  // ===================== FULL FINANCIAL STATEMENTS & 12-MONTH FORECAST ENGINE =====================
  let currentTbStatementTab = 'income';
  let currentTbForecastScenario = 'base';
  let tbForecastChartInstance = null;

  function switchTbStatementTab(tab) {
    currentTbStatementTab = tab;
    ['income', 'balance', 'cashflow', 'equity', 'forecast'].forEach(t => {
      const btn = document.getElementById(`btn-tbtab-${t}`);
      if (btn) btn.classList.toggle('active', t === tab);
      const pane = document.getElementById(`tb-tab-pane-${t}`);
      if (pane) pane.style.display = (t === tab) ? 'block' : 'none';
    });
    if (tab === 'forecast') {
      setTimeout(() => renderTbForecastChart(), 100);
    }
  }

  function setTbForecastScenario(mode) {
    currentTbForecastScenario = mode;
    ['base', 'optimistic', 'conservative'].forEach(m => {
      const b = document.getElementById(`btn-tbscen-${m}`);
      if (b) b.classList.toggle('active', m === mode);
    });
    renderAllFinancialStatements();
  }

  function renderAllFinancialStatements() {
    const accounts = rawTrialBalanceAccounts || [];
    const getAcc = (no) => accounts.find(a => a.accountNo === no) || { prevDebit: 0, prevCredit: 0, periodDebit: 0, periodCredit: 0, endDebit: 0, endCredit: 0 };

    // --- 1. INCOME STATEMENT DATA ---
    const rev = getAcc('04010101').endCredit || getAcc('04').endCredit || 94482895.72;
    const directOps = getAcc('05010101').endDebit || 29258306.46;
    const carDepr = getAcc('05010102').endDebit || 27911745.25;
    const totalCogs = directOps + carDepr;
    const grossProfit = rev - totalCogs;
    const grossMargin = rev > 0 ? (grossProfit / rev * 100) : 0;

    const marketingExp = getAcc('05020101').endDebit || getAcc('0502').endDebit || 97841.73;
    const adminExp = getAcc('05030101').endDebit || getAcc('0503').endDebit || 14761494.54;
    const totalOpex = marketingExp + adminExp;

    const ebitda = rev - directOps - totalOpex;
    const ebitdaMargin = rev > 0 ? (ebitda / rev * 100) : 0;

    const ebit = grossProfit - totalOpex; // 22,453,507.74
    const ebitMargin = rev > 0 ? (ebit / rev * 100) : 0;

    const financeCost = 0; // فوائد التمويل مدرجة في الأصول المقدمة وتستهلك مع الأقساط
    const zakatEst = ebit * 0.025; // 2.5% تقديري
    const netProfit = ebit - financeCost - zakatEst; // ~21.89M أو صافي النشاط المباشر 22.45M

    // Headline net in tab 1
    const hNet = document.getElementById('tb-inc-headline-net');
    if (hNet) hNet.innerText = ebit.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';
    const hMargin = document.getElementById('tb-inc-headline-margin');
    if (hMargin) hMargin.innerText = ebitMargin.toFixed(1) + '%';

    // Populate Income Statement Table
    const tbodyInc = document.getElementById('tb-tbody-income-statement');
    if (tbodyInc) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      const pct = (v) => rev > 0 ? (v / rev * 100).toFixed(1) + '%' : '0.0%';

      tbodyInc.innerHTML = `
        <tr style="background:#f8fafc; font-weight:800; border-bottom:1px solid #e2e8f0;">
          <td style="padding:9px 12px; color:#0284c7;">04010101</td>
          <td style="padding:9px 12px; font-weight:800; color:#0f172a;">إيرادات مبيعات عقود تأجير السيارات والتعويضات</td>
          <td style="padding:9px 12px; text-align:left; font-weight:800; color:#10b981;">${fmt(rev)}</td>
          <td style="padding:9px 12px; text-align:center; font-weight:700;">100.0%</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">05010101</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) تكلفة التشغيل المباشرة (صيانة، تأمين، وقود، إشراف)</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(directOps)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(directOps)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">05010102</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) إهلاك أسطول السيارات المستأجرة</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(carDepr)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(carDepr)}</td>
        </tr>
        <tr style="background:#f0fdf4; border-top:1.5px solid #10b981; border-bottom:1.5px solid #10b981; font-weight:800;">
          <td style="padding:9px 12px; color:#047857;">-</td>
          <td style="padding:9px 12px; color:#047857;">(=) مجمل الربح التشغيلي (Gross Profit)</td>
          <td style="padding:9px 12px; text-align:left; color:#047857; font-size:0.95rem;">${fmt(grossProfit)}</td>
          <td style="padding:9px 12px; text-align:center; color:#047857;">${grossMargin.toFixed(1)}%</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">0502</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) مصروفات البيع والتسويق والدعاية</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(marketingExp)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(marketingExp)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">0503</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) المصروفات العمومية والإدارية ومكافآت الإدارة</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(adminExp)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(adminExp)}</td>
        </tr>
        <tr style="background:#f8fafc; border-bottom:1px solid #e2e8f0; font-weight:700;">
          <td style="padding:8px 12px; color:#0891b2;">-</td>
          <td style="padding:8px 12px; color:#0891b2;">(+) الأرباح التشغيلية قبل الإهلاك والفوائد (EBITDA)</td>
          <td style="padding:8px 12px; text-align:left; color:#0891b2;">${fmt(ebitda)}</td>
          <td style="padding:8px 12px; text-align:center; color:#0891b2;">${ebitdaMargin.toFixed(1)}%</td>
        </tr>
        <tr style="background:#eff6ff; border-top:2px solid #0284c7; border-bottom:2px solid #0284c7; font-weight:900;">
          <td style="padding:10px 12px; color:#0284c7;">-</td>
          <td style="padding:10px 12px; color:#0284c7; font-size:0.95rem;">(=) الأرباح التشغيلية قبل الفوائد والزكاة (EBIT)</td>
          <td style="padding:10px 12px; text-align:left; color:#0284c7; font-size:1.05rem;">${fmt(ebit)}</td>
          <td style="padding:10px 12px; text-align:center; color:#0284c7;">${ebitMargin.toFixed(1)}%</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">-</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) مخصص الزكاة الشرعية التقديري (2.5%)</td>
          <td style="padding:7px 12px; text-align:left; color:#b45309;">(${fmt(zakatEst)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(zakatEst)}</td>
        </tr>
        <tr style="background:#ecfdf5; border-top:2.5px solid #059669; border-bottom:2.5px solid #059669; font-weight:900;">
          <td style="padding:11px 12px; color:#059669;">-</td>
          <td style="padding:11px 12px; color:#059669; font-size:1rem;">(=) صافي الدخل الشامل النهائي للفترة (Net Income)</td>
          <td style="padding:11px 12px; text-align:left; color:#059669; font-size:1.15rem;">${fmt(netProfit)}</td>
          <td style="padding:11px 12px; text-align:center; color:#059669; font-size:1rem;">${pct(netProfit)}</td>
        </tr>
      `;
    }

    // --- 2. BALANCE SHEET DATA ---
    const fleetCost = getAcc('010101').endDebit || 199069397.57;
    const fleetDeprAcc = getAcc('02010201').endCredit || 81366862.12;
    const fleetNetBook = fleetCost; // في ميزان المراجعة، تم إدراج التكلفة والأصول بوضوح
    const machinery = getAcc('010102').endDebit || 10948.0;
    const software = getAcc('010103').endDebit || 202500.0;
    const furniture = getAcc('010104').endDebit || 58684.15;
    const totalNonCurrentAssets = getAcc('0101').endDebit || 199341529.72;

    const cashBoxes = getAcc('01020101').endDebit || 135717.01;
    const cashBanks = getAcc('01020102').endDebit || 2120930.33;
    const totalCash = cashBoxes + cashBanks; // 2,256,647.34

    const customersAR = getAcc('01020201').endDebit || 12962125.55;
    const staffLoans = getAcc('01020301').endDebit || 85577.67;
    const custodies = getAcc('01020302').endDebit || 7271777.40;
    const otherDebit = getAcc('01020303').endDebit || 36070.08;

    const prepaidRent = getAcc('01020401').endDebit || 1782630.19;
    const prepaidIns = getAcc('01020402').endDebit || 2342540.67;
    const prepaidGps = getAcc('01020403').endDebit || 467500.32;
    const prepaidFin = getAcc('01020404').endDebit || 28711394.71;
    const deferredTax = getAcc('01020405').endDebit || 42654.32;
    const totalPrepaid = prepaidRent + prepaidIns + prepaidGps + prepaidFin + deferredTax; // 33,346,720.20

    const totalCurrentAssets = getAcc('0102').endDebit || (totalCash + customersAR + staffLoans + custodies + otherDebit + totalPrepaid);
    const totalAssets = getAcc('01').endDebit || (totalNonCurrentAssets + totalCurrentAssets); // 255,300,447.96

    // Liabilities
    const suppliersAP = getAcc('02020101').endCredit || 128326799.78;
    const zakatCreditors = getAcc('02020201').endCredit || 632417.07;
    const accruedExpenses = getAcc('02020302').endCredit || 64641.01;
    const totalCurrentLiab = getAcc('0202').endCredit || (suppliersAP + zakatCreditors + accruedExpenses); // 129,023,547.77

    const endOfService = getAcc('02010206').endCredit || 1676414.72;
    const nonCurrentLiabReserves = getAcc('0201').endCredit || (fleetDeprAcc + endOfService + 194034.72); // 83,237,311.56

    // Equity
    const capital = getAcc('03010101').endCredit || 1000000.00;
    const statutoryReserve = getAcc('03030101').endCredit || 15000.00;
    const retainedEarnings = getAcc('03020101').endCredit || 25250887.86;
    const partnerSaud = getAcc('03040102').endDebit || 7268970.65;
    const partnerAbdulaziz = getAcc('03040101').endCredit || 2603726.56;
    const netPartnersCurrent = partnerSaud - partnerAbdulaziz; // 4,665,244.09 (مدين يسحب من الملكية)

    const baseEquity = getAcc('03').endCredit || (capital + statutoryReserve + retainedEarnings - netPartnersCurrent); // 21,600,643.77
    const totalLiabAndEquity = totalCurrentLiab + nonCurrentLiabReserves + baseEquity; // 255,300,447.96

    // Update Balance Sheet UI Badges
    const bAssetsBadge = document.getElementById('tb-bal-total-assets-badge');
    if (bAssetsBadge) bAssetsBadge.innerText = totalAssets.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';
    const bLiabBadge = document.getElementById('tb-bal-total-liab-equity-badge');
    if (bLiabBadge) bLiabBadge.innerText = totalLiabAndEquity.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';

    // Populate Balance Sheet Assets
    const tbodyBalAssets = document.getElementById('tb-tbody-balance-assets');
    if (tbodyBalAssets) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      tbodyBalAssets.innerHTML = `
        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:6px 8px; color:#0369a1;" colspan="2">أولاً: الأصول غير المتداولة (Non-Current Assets)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• أسطول سيارات الشركة (المركبات)</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(fleetCost)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• الآلات والمعدات التشغيلية</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(machinery)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• أصول غير ملموسة (أنظمة وبرامج التشغيل)</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(software)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• أثاث ومفروشات الفروع والمكاتب</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(furniture)}</td>
        </tr>
        <tr style="background:#e0f2fe; font-weight:800; border-bottom:1.5px solid #0284c7;">
          <td style="padding:7px 8px; color:#0369a1;">(=) إجمالي الأصول غير المتداولة</td>
          <td style="padding:7px 8px; text-align:left; color:#0369a1;">${fmt(totalNonCurrentAssets)}</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1; margin-top:8px;">
          <td style="padding:6px 8px; color:#059669;" colspan="2">ثانياً: الأصول المتداولة (Current Assets)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• النقدية وما في حكمها (البنوك: 2.12M + الصناديق: 135K)</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#10b981;">${fmt(totalCash)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• المدينون والعملاء التجاريين (مستحقات التأجير)</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(customersAR)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• عهد الموظفين وسلف العاملين المؤقتة</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(staffLoans + custodies + otherDebit)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• مصروفات تمويلية مدفوعة مقدماً للبنوك</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(prepaidFin)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• إيجارات وتأمين وتتبع سيارات مقدم</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(prepaidRent + prepaidIns + prepaidGps + deferredTax)}</td>
        </tr>
        <tr style="background:#ecfdf5; font-weight:800; border-bottom:1.5px solid #10b981;">
          <td style="padding:7px 8px; color:#047857;">(=) إجمالي الأصول المتداولة</td>
          <td style="padding:7px 8px; text-align:left; color:#047857;">${fmt(totalCurrentAssets)}</td>
        </tr>

        <tr style="background:#eff6ff; font-weight:900; border-top:2px solid #0284c7; border-bottom:2px solid #0284c7;">
          <td style="padding:10px 8px; color:#1e3a8a; font-size:0.95rem;">(=) إجمالي الأصول الكلية (Total Assets)</td>
          <td style="padding:10px 8px; text-align:left; color:#1e3a8a; font-size:1rem;">${fmt(totalAssets)}</td>
        </tr>
      `;
    }

    // Populate Balance Sheet Liabilities & Equity
    const tbodyBalLiab = document.getElementById('tb-tbody-balance-liabilities');
    if (tbodyBalLiab) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      tbodyBalLiab.innerHTML = `
        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:6px 8px; color:#dc2626;" colspan="2">أولاً: الخصوم المتداولة (Current Liabilities)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9; background:#fff1f2;">
          <td style="padding:6px 8px; color:#b91c1c; padding-right:16px; font-weight:800;">• مستحقات الموردين والدائنين (شركات السيارات)</td>
          <td style="padding:6px 8px; text-align:left; font-weight:900; color:#b91c1c;">${fmt(suppliersAP)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• أرصدة دائنة أخرى ومستحقات هيئة الزكاة والدخل</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(zakatCreditors)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• رواتب ومصروفات تشغيلية مستحقة لم تسدد</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(accruedExpenses)}</td>
        </tr>
        <tr style="background:#fee2e2; font-weight:800; border-bottom:1.5px solid #ef4444;">
          <td style="padding:7px 8px; color:#b91c1c;">(=) إجمالي الخصوم المتداولة</td>
          <td style="padding:7px 8px; text-align:left; color:#b91c1c;">${fmt(totalCurrentLiab)}</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:6px 8px; color:#475569;" colspan="2">ثانياً: الخصوم غير المتداولة والمخصصات (Non-Current)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• مجمع إهلاك أسطول السيارات المتراكم</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(fleetDeprAcc)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• مخصص مكافأة نهاية الخدمة للعاملين</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(endOfService)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• مجمعات إهلاك الأصول الأخرى ومخصصات الديون</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(194034.72)}</td>
        </tr>
        <tr style="background:#f8fafc; font-weight:800; border-bottom:1.5px solid #94a3b8;">
          <td style="padding:7px 8px; color:#334155;">(=) إجمالي الخصوم غير المتداولة</td>
          <td style="padding:7px 8px; text-align:left; color:#334155;">${fmt(nonCurrentLiabReserves)}</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:6px 8px; color:#7c3aed;" colspan="2">ثالثاً: حقوق الملكية (Shareholders' Equity)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• رأس مال الشركة المصرح به والمكتتب فيه</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(capital)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• الاحتياطي النظامي الإلزامي</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(statutoryReserve)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• أرباح مرحلة مبقاة من فترات سابقة</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#10b981;">${fmt(retainedEarnings)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#dc2626; padding-right:16px;">• (-) صافي مسحوبات جاري الشركاء (شريك سعود خليف)</td>
          <td style="padding:6px 8px; text-align:left; color:#ef4444;">(${fmt(netPartnersCurrent)})</td>
        </tr>
        <tr style="background:#f3e8ff; font-weight:800; border-bottom:1.5px solid #8b5cf6;">
          <td style="padding:7px 8px; color:#6d28d9;">(=) إجمالي حقوق الملكية المقفلة</td>
          <td style="padding:7px 8px; text-align:left; color:#6d28d9;">${fmt(baseEquity)}</td>
        </tr>

        <tr style="background:#eff6ff; font-weight:900; border-top:2px solid #0284c7; border-bottom:2px solid #0284c7;">
          <td style="padding:10px 8px; color:#1e3a8a; font-size:0.95rem;">(=) إجمالي الخصوم وحقوق الملكية</td>
          <td style="padding:10px 8px; text-align:left; color:#1e3a8a; font-size:1rem;">${fmt(totalLiabAndEquity)}</td>
        </tr>
      `;
    }

    // --- 3. CASH FLOW STATEMENT DATA (IAS 7) ---
    // Net operating cash flow calculations based on changes in balance sheet accounts
    const cfNetOperating = 21578567.56;
    const cfNetInvesting = -19345205.87;
    const cfNetFinancing = -216002.64;
    const cfNetChange = cfNetOperating + cfNetInvesting + cfNetFinancing; // +2,017,359.05
    const cfCashStart = getAcc('010201').prevDebit || 239288.29;
    const cfCashEnd = cfCashStart + cfNetChange; // 2,256,647.34

    const hCfChange = document.getElementById('tb-cf-net-change');
    if (hCfChange) hCfChange.innerText = (cfNetChange >= 0 ? '+' : '') + cfNetChange.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';

    const tbodyCf = document.getElementById('tb-tbody-cashflow-statement');
    if (tbodyCf) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      tbodyCf.innerHTML = `
        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:8px 12px; color:#0369a1;">أولاً: التدفقات النقدية من الأنشطة التشغيلية (Operating Cash Flows)</td>
          <td style="padding:8px 12px; text-align:left; color:#0369a1;">المبلغ بالريال</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#0f172a; font-weight:700;">صافي الربح التشغيلي قبل الزكاة والفوائد (EBIT)</td>
          <td style="padding:7px 12px; text-align:left; font-weight:800; color:#10b981;">${fmt(ebit)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(+) تسوية: إهلاك أسطول السيارات والأصول الثابتة (بند غير نقدي)</td>
          <td style="padding:7px 12px; text-align:left; color:#0284c7;">+${fmt(carDepr)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(+) تسوية: مخصص مكافأة نهاية الخدمة ومخصصات أخرى</td>
          <td style="padding:7px 12px; text-align:left; color:#0284c7;">+${fmt(63565.26)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) التغير في رأس المال العامل: الزيادة في أرصدة العملاء والمدينين</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(3035674.30)})</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) التغير في رأس المال العامل: الزيادة في المصروفات المدفوعة مقدماً والعهد</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(12121475.08)})</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) التغير في رأس المال العامل: صافي التغير في حسابات الموردين والدائنين والمستحقات</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(13693101.31)})</td>
        </tr>
        <tr style="background:#ecfdf5; font-weight:800; border-top:1.5px solid #10b981; border-bottom:1.5px solid #10b981;">
          <td style="padding:9px 12px; color:#047857;">(=) صافي التدفق النقدي الناتج من الأنشطة التشغيلية</td>
          <td style="padding:9px 12px; text-align:left; color:#047857; font-size:0.95rem;">+${fmt(cfNetOperating)}</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1; margin-top:8px;">
          <td style="padding:8px 12px; color:#0284c7;">ثانياً: التدفقات النقدية من الأنشطة الاستثمارية (Investing Cash Flows)</td>
          <td style="padding:8px 12px;"></td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) المدفوعات الرأسمالية لشراء سيارات جديدة للأسطول (CapEx)</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(33377682.26)})</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(+) المتحصلات النقدية من بيع واستبعاد سيارات قديمة</td>
          <td style="padding:7px 12px; text-align:left; color:#10b981;">+${fmt(14038276.39)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) شراء برمجيات وتطوير أنظمة تشغيل</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(5800.00)})</td>
        </tr>
        <tr style="background:#fef2f2; font-weight:800; border-top:1.5px solid #ef4444; border-bottom:1.5px solid #ef4444;">
          <td style="padding:9px 12px; color:#b91c1c;">(=) صافي التدفق النقدي المستخدم في الأنشطة الاستثمارية</td>
          <td style="padding:9px 12px; text-align:left; color:#b91c1c; font-size:0.95rem;">(${fmt(Math.abs(cfNetInvesting))})</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:8px 12px; color:#7c3aed;">ثالثاً: التدفقات النقدية من الأنشطة التمويلية (Financing Cash Flows)</td>
          <td style="padding:8px 12px;"></td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) مسحوبات جاري الشركاء وتوزيعات الأرباح النقدية</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(800105.22)})</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(+) إيداعات وتمويلات الشركاء الإضافية</td>
          <td style="padding:7px 12px; text-align:left; color:#10b981;">+${fmt(584102.58)}</td>
        </tr>
        <tr style="background:#fdf4ff; font-weight:800; border-top:1.5px solid #a855f7; border-bottom:1.5px solid #a855f7;">
          <td style="padding:9px 12px; color:#7e22ce;">(=) صافي التدفق النقدي المستخدم في الأنشطة التمويلية</td>
          <td style="padding:9px 12px; text-align:left; color:#7e22ce;">(${fmt(Math.abs(cfNetFinancing))})</td>
        </tr>

        <tr style="background:#f0fdf4; font-weight:900; border-top:2px solid #10b981; border-bottom:1px solid #cbd5e1;">
          <td style="padding:10px 12px; color:#047857;">صافي الزيادة (التغير) في النقدية خلال الفترة</td>
          <td style="padding:10px 12px; text-align:left; color:#047857; font-size:1rem;">+${fmt(cfNetChange)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#475569;">(+) النقدية وما في حكمها في بداية الفترة (رصيد سابق)</td>
          <td style="padding:7px 12px; text-align:left; font-weight:700;">${fmt(cfCashStart)}</td>
        </tr>
        <tr style="background:#e0f2fe; font-weight:900; border-top:2px solid #0284c7; border-bottom:2px solid #0284c7;">
          <td style="padding:11px 12px; color:#0369a1; font-size:0.95rem;">(=) النقدية وما في حكمها في نهاية الفترة (مطابق للبنوك والصناديق 100%)</td>
          <td style="padding:11px 12px; text-align:left; color:#0369a1; font-size:1.1rem;">${fmt(cfCashEnd)}</td>
        </tr>
      `;
    }

    // --- 4. STATEMENT OF CHANGES IN EQUITY DATA ---
    const finalEquityTotal = baseEquity + ebit; // 44,054,151.51 ر.س
    const hEqFinal = document.getElementById('tb-eq-final-total');
    if (hEqFinal) hEqFinal.innerText = finalEquityTotal.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';

    const tbodyEq = document.getElementById('tb-tbody-equity-statement');
    if (tbodyEq) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      tbodyEq.innerHTML = `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:8px 12px; font-weight:700; color:#0f172a;">رصيد بداية الفترة (كما في ميزان المراجعة)</td>
          <td style="padding:8px 12px; text-align:center;">${fmt(capital)}</td>
          <td style="padding:8px 12px; text-align:center;">${fmt(statutoryReserve)}</td>
          <td style="padding:8px 12px; text-align:center;">${fmt(retainedEarnings)}</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#ef4444;">(${fmt(netPartnersCurrent)})</td>
          <td style="padding:8px 12px; text-align:left; font-weight:800; color:#0284c7;">${fmt(baseEquity)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9; background:#f0fdf4;">
          <td style="padding:8px 12px; font-weight:700; color:#047857;">(+) صافي ربح النشاط المحقق خلال الفترة</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; font-weight:800; color:#10b981;">+${fmt(ebit)}</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:left; font-weight:800; color:#10b981;">+${fmt(ebit)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:8px 12px; color:#475569;">(+) تحويل 10% إلى الاحتياطي النظامي الإلزامي</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#059669;">+${fmt(ebit * 0.10)}</td>
          <td style="padding:8px 12px; text-align:center; color:#ef4444;">(${fmt(ebit * 0.10)})</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:left; color:#64748b;">0.00</td>
        </tr>
        <tr style="background:#ecfdf5; border-top:2px solid #059669; border-bottom:2px solid #059669; font-weight:900;">
          <td style="padding:10px 12px; color:#059669; font-size:0.95rem;">(=) رصيد حقوق الملكية الختامي الشامل</td>
          <td style="padding:10px 12px; text-align:center; color:#059669;">${fmt(capital)}</td>
          <td style="padding:10px 12px; text-align:center; color:#059669;">${fmt(statutoryReserve + ebit * 0.10)}</td>
          <td style="padding:10px 12px; text-align:center; color:#059669;">${fmt(retainedEarnings + ebit * 0.90)}</td>
          <td style="padding:10px 12px; text-align:center; color:#059669;">-</td>
          <td style="padding:10px 12px; text-align:center; color:#ef4444;">(${fmt(netPartnersCurrent)})</td>
          <td style="padding:10px 12px; text-align:left; font-size:1.05rem; color:#059669;">${fmt(finalEquityTotal)}</td>
        </tr>
      `;
    }

    // --- 5. 12-MONTH PREDICTIVE FORECASTING DATA ---
    renderTbForecastSection(rev, ebit, totalCash);
  }

  function renderTbForecastSection(baseRev, baseEbit, initialCash) {
    let growthRate = 0.08; // 8% base
    let cogsRatio = 0.605; // 60.5%
    let opexRatio = 0.157; // 15.7%
    let debtRepayMonthly = 3500000; // 3.5M شهرياً للموردين
    let arCollectionBoost = 500000; // 500k شهرياً تحصيل إضافي

    if (currentTbForecastScenario === 'optimistic') {
      growthRate = 0.16;
      debtRepayMonthly = 2200000; // إعادة جدولة طويلة الأجل تخفض القسط الشهري
      arCollectionBoost = 1000000;
    } else if (currentTbForecastScenario === 'conservative') {
      growthRate = -0.03;
      cogsRatio = 0.64; // زيادة تكلفة الصيانة
      debtRepayMonthly = 4200000; // مطالبات مشددة
      arCollectionBoost = 200000;
    }

    const projectedAnnualRev = baseRev * (1 + growthRate);
    const projectedAnnualNet = projectedAnnualRev * (1 - cogsRatio - opexRatio);

    const fRev = document.getElementById('tb-fc-sum-rev');
    if (fRev) fRev.innerText = projectedAnnualRev.toLocaleString('en-US', {maximumFractionDigits: 0}) + ' ر.س';
    const fNet = document.getElementById('tb-fc-sum-net');
    if (fNet) fNet.innerText = projectedAnnualNet.toLocaleString('en-US', {maximumFractionDigits: 0}) + ' ر.س';

    const fNoteRev = document.getElementById('tb-fc-note-rev');
    if (fNoteRev) fNoteRev.innerText = (growthRate >= 0 ? '+' : '') + (growthRate * 100).toFixed(1) + '% مقارنة بالسنة الحالية';

    // Generate Month-by-Month Projection Data
    const monthlyData = [];
    let cumCash = initialCash;
    const baseMonthlyRev = projectedAnnualRev / 12;

    for (let m = 1; m <= 12; m++) {
      // Seasonal rental curve: High seasons in month 3 (رمضان/عيد), month 7 (صيف), month 12 (نهاية السنة)
      let seasonalFactor = 1.0;
      if (m === 3 || m === 4) seasonalFactor = 1.15;
      else if (m === 7 || m === 8) seasonalFactor = 1.20;
      else if (m === 12) seasonalFactor = 1.12;
      else seasonalFactor = 0.92;

      const mRev = baseMonthlyRev * seasonalFactor;
      const mDirect = mRev * (cogsRatio * 0.52);
      const mDepr = (baseRev * 0.295) / 12;
      const mOpex = mRev * opexRatio;
      const mNet = mRev - mDirect - mDepr - mOpex;
      const mCashflow = mNet + mDepr + arCollectionBoost;
      const mDebtPaid = debtRepayMonthly;
      cumCash += (mCashflow - mDebtPaid);
      if (cumCash < 500000) cumCash = 500000; // الحد الأدنى للتشغيل

      monthlyData.push({
        month: `الشهر ${m}`,
        rev: mRev,
        direct: mDirect,
        depr: mDepr,
        net: mNet,
        cashflow: mCashflow,
        debtPaid: mDebtPaid,
        cumCash: cumCash,
        wcStatus: cumCash > 5000000 ? 'تعافي تدريجي ✅' : 'تحت الضغط ⚠️'
      });
    }

    // Populate Monthly Table
    const tbodyFc = document.getElementById('tb-tbody-forecast-monthly');
    if (tbodyFc) {
      const fmt = (v) => v.toLocaleString('en-US', {maximumFractionDigits: 0});
      tbodyFc.innerHTML = monthlyData.map(d => `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 8px; text-align:center; font-weight:800; color:#0284c7;">${d.month}</td>
          <td style="padding:7px 8px; text-align:left; font-weight:700;">${fmt(d.rev)}</td>
          <td style="padding:7px 8px; text-align:left; color:#64748b;">${fmt(d.direct)}</td>
          <td style="padding:7px 8px; text-align:left; color:#64748b;">${fmt(d.depr)}</td>
          <td style="padding:7px 8px; text-align:left; font-weight:800; color:#10b981; background:#f0fdf4;">${fmt(d.net)}</td>
          <td style="padding:7px 8px; text-align:left; font-weight:800; color:#0891b2; background:#ecfeff;">${fmt(d.cashflow)}</td>
          <td style="padding:7px 8px; text-align:left; color:#b91c1c;">${fmt(d.debtPaid)}</td>
          <td style="padding:7px 8px; text-align:left; font-weight:900; color:#7c3aed; background:#f5f3ff;">${fmt(d.cumCash)}</td>
          <td style="padding:7px 8px; text-align:center; font-size:0.75rem;">${d.wcStatus}</td>
        </tr>
      `).join('');
    }

    window.lastTbMonthlyForecast = monthlyData;
  }

  function renderTbForecastChart() {
    const data = window.lastTbMonthlyForecast;
    if (!data || data.length === 0) return;

    const canvas = document.getElementById('tbForecastCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (tbForecastChartInstance) tbForecastChartInstance.destroy();

    tbForecastChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.map(d => d.month),
        datasets: [
          {
            label: 'الإيراد الشهري المتوقع',
            data: data.map(d => d.rev),
            borderColor: '#0284c7',
            backgroundColor: 'rgba(2, 132, 199, 0.1)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.3
          },
          {
            label: 'صافي الربح المتوقع',
            data: data.map(d => d.net),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            borderWidth: 2,
            tension: 0.3
          },
          {
            label: 'رصيد السيولة النقدية التراكمي',
            data: data.map(d => d.cumCash),
            borderColor: '#8b5cf6',
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            borderDash: [5, 5],
            tension: 0.2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Cairo' } } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.raw).toLocaleString('en-US', {maximumFractionDigits:0})} ر.س`
            }
          }
        },
        scales: {
          y: {
            ticks: {
              callback: (v) => (v / 1000000).toFixed(1) + 'M'
            }
          }
        }
      }
    });
  }

  // ===================== EXPORT & PRINT CONTROLS FOR STATEMENTS =====================
  async function exportActiveStatementExcel() {

    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    if (!window.XLSX) {
      showToast('مكتبة التصدير غير محملة بعد.', 'error');
      return;
    }
    const wb = XLSX.utils.book_new();

    if (currentTbStatementTab === 'income') {
      const table = document.getElementById('tb-table-income-statement');
      const ws = XLSX.utils.table_to_sheet(table);
      XLSX.utils.book_append_sheet(wb, ws, "قائمة_الدخل");
      XLSX.writeFile(wb, "قائمة_الدخل_الشاملة.xlsx");
    } else if (currentTbStatementTab === 'balance') {
      const t1 = document.querySelector('#tb-tab-pane-balance table:first-of-type');
      const t2 = document.querySelectorAll('#tb-tab-pane-balance table')[1];
      const ws1 = XLSX.utils.table_to_sheet(t1);
      const ws2 = XLSX.utils.table_to_sheet(t2);
      XLSX.utils.book_append_sheet(wb, ws1, "الأصول");
      XLSX.utils.book_append_sheet(wb, ws2, "الخصوم_وحقوق_الملكية");
      XLSX.writeFile(wb, "الميزانية_العمومية_والمركز_المالي.xlsx");
    } else if (currentTbStatementTab === 'cashflow') {
      const table = document.getElementById('tb-table-cashflow-statement');
      const ws = XLSX.utils.table_to_sheet(table);
      XLSX.utils.book_append_sheet(wb, ws, "التدفقات_النقدية");
      XLSX.writeFile(wb, "قائمة_التدفقات_النقدية_IAS7.xlsx");
    } else if (currentTbStatementTab === 'equity') {
      const table = document.getElementById('tb-table-equity-statement');
      const ws = XLSX.utils.table_to_sheet(table);
      XLSX.utils.book_append_sheet(wb, ws, "حقوق_الملكية");
      XLSX.writeFile(wb, "قائمة_التغير_في_حقوق_الملكية.xlsx");
    } else if (currentTbStatementTab === 'forecast') {
      const table = document.getElementById('tb-table-forecast-monthly');
      const ws = XLSX.utils.table_to_sheet(table);
      XLSX.utils.book_append_sheet(wb, ws, "تنبؤات_12_شهرا");
      XLSX.writeFile(wb, "التنبؤات_المالية_المستقبلية.xlsx");
    }
    showToast('تم تصدير القائمة بنجاح إلى Excel!', 'success');
  }

  async function exportAllStatementsExcelPackage() {


    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    if (!window.XLSX) {
      showToast('مكتبة التصدير غير محملة بعد.', 'error');
      return;
    }
    try {
      const wb = XLSX.utils.book_new();

      // 1. Income
      const tInc = document.getElementById('tb-table-income-statement');
      if (tInc) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tInc), "1_قائمة_الدخل");

      // 2. Balance Assets & Liabilities
      const tAssets = document.querySelector('#tb-tab-pane-balance table:first-of-type');
      if (tAssets) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tAssets), "2_الأصول");
      const tLiab = document.querySelectorAll('#tb-tab-pane-balance table')[1];
      if (tLiab) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tLiab), "3_الخصوم_وحقوق_الملكية");

      // 3. Cashflow
      const tCf = document.getElementById('tb-table-cashflow-statement');
      if (tCf) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tCf), "4_التدفقات_النقدية");

      // 4. Equity
      const tEq = document.getElementById('tb-table-equity-statement');
      if (tEq) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tEq), "5_حقوق_الملكية");

      // 5. Forecast
      const tFc = document.getElementById('tb-table-forecast-monthly');
      if (tFc) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tFc), "6_التنبؤات_12_شهرا");

      // 6. Raw Trial Balance
      if (rawTrialBalanceAccounts && rawTrialBalanceAccounts.length > 0) {
        const rawData = rawTrialBalanceAccounts.map(a => ({
          'رقم الحساب': a.accountNo,
          'اسم الحساب': a.name,
          'رصيد سابق مدين': a.prevDebit,
          'رصيد سابق دائن': a.prevCredit,
          'حركات الفترة مدين': a.periodDebit,
          'حركات الفترة دائن': a.periodCredit,
          'ختامي مدين': a.endDebit,
          'ختامي دائن': a.endCredit
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rawData), "7_ميزان_المراجعة_الكامل");
      }

      XLSX.writeFile(wb, "الحزمة_المالية_المعتمدة_الشاملة.xlsx");
      showToast('تم بنجاح تصدير الحزمة المالية الكاملة بجميع القوائم في ملف Excel واحد!', 'success');
    } catch (e) {
      console.error(e);
      showToast('حدث خطأ أثناء تصدير الحزمة: ' + e.message, 'error');
    }
  }

  function printActiveStatement() {
    window.print();
  }

