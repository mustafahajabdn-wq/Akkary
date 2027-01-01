// حِرفتي — مصدر واحد لحل موقع المهني في نموذجه وإدارة المهنيين:
// district نصاً = أدق مكان مختار (القرية إن اختيرت وإلا المنطقة)،
// والمعرّفات الثلاثة محفوظة معاً. الصفوف القديمة التي كُتب فيها اسم
// القرية في district بلا village_id تُحلّ إلى قريتها ومنطقتها الأم،
// فلا تعرض الإدارة قرية ويعرض نموذج المهني «—».
export function resolveProLocation(row, loc) {
  const cities = loc?.cities || [], districts = loc?.districts || [],
    villages = loc?.villages || [];
  const city = cities.find(c => String(c.id) === String(row?.city_id ?? ""))
    || cities.find(c => c.name === row?.city) || null;
  const cityDistricts = city
    ? districts.filter(d => String(d.city_id) === String(city.id)) : districts;
  let village = villages.find(v =>
    String(v.id) === String(row?.village_id ?? "")) || null;
  if (!village && row?.district)
    village = villages.find(v => v.name === row.district
      && cityDistricts.some(d => String(d.id) === String(v.district_id)))
      || null;
  const district = districts.find(d =>
      String(d.id) === String(row?.district_id ?? ""))
    || cityDistricts.find(d => d.name === row?.district)
    || (village ? districts.find(d =>
        String(d.id) === String(village.district_id)) : null)
    || null;
  return {
    city_id: city ? String(city.id) : (row?.city_id ?? ""),
    city: city?.name || row?.city || "",
    district_id: district ? String(district.id) : (row?.district_id ?? ""),
    district: village?.name || district?.name || row?.district || "",
    village_id: village ? String(village.id) : (row?.village_id ?? ""),
  };
}
