// Which realistic character plays each person. Files are in public/people.
const WORKER = "Construction_Male_03";
export const TEAM_CAST = { ngozi: "Medical_Female_01", tunde: "Construction_Male_08", ada: "Chef_Female_01", musa: "Male_Adult_17", grace: "Medical_Female_01", dr: "Business_Male_05" };
const CAST = {
  free: { p: "Male_Adult_12" }, s1: { p: "Male_Adult_04" }, s2: { p: WORKER }, s3: { p: "Chef_Female_01" }, s4: { p: "Male_Adult_01" },
  s5: { p: "Business_Male_05" }, s6: { p: "Male_Adult_17" }, s7: { p: WORKER }, s9: { p: "Male_Adult_17" }, s10: { a: WORKER, b: "Male_Adult_04" },
  s11: { c1: "Male_Adult_17", c2: "Male_Adult_12", c3: "Male_Adult_04", c4: WORKER, c5: "Business_Male_05", c6: "Male_Adult_01", c7: "Female_Adult_03", c8: "Chef_Female_01" },
  s12: { p: "Business_Male_05" }, s13: { p: "Female_Adult_03" }, s14: { p: "Male_Adult_12" },
  s15: { p: "Male_Adult_04" }, s16: { p: WORKER }, s17: { p: "Male_Adult_12" }, s18: { p: WORKER }, s19: { p: "Female_Adult_03" }, s20: { p: WORKER },
};
export const castOf = (scenarioId, patientId) => CAST[scenarioId]?.[patientId] || WORKER;
export const personUrl = (name) => `/people/${name}.glb`;
