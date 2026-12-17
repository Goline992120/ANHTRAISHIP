export interface RachGiaLandmark {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  keywords: string[];
}

export const RACH_GIA_LANDMARKS: RachGiaLandmark[] = [
  {
    id: 'cho-rg',
    name: 'Chợ Rạch Giá (Nguyễn Bỉnh Khiêm)',
    area: 'Vĩnh Thanh',
    lat: 10.0125,
    lng: 105.0802,
    keywords: ['chợ rạch giá', 'nguyễn bỉnh khiêm', 'vĩnh thanh'],
  },
  {
    id: 'vincom',
    name: 'Vincom Plaza Kiên Giang',
    area: 'Vĩnh Bảo',
    lat: 9.9985,
    lng: 105.0912,
    keywords: ['vincom', 'tôn đức thắng', 'cô bắc'],
  },
  {
    id: 'ben-tau',
    name: 'Bến tàu Rạch Giá (Phú Quốc / Nam Du)',
    area: 'Vĩnh Thanh Vân',
    lat: 10.0048,
    lng: 105.0751,
    keywords: ['bến tàu', 'phú quốc', 'nam du', 'hòn sơn', 'nguyễn công trứ'],
  },
  {
    id: 'tam-quan',
    name: 'Cổng Tam Quan (Nguyễn Trung Trực)',
    area: 'Vĩnh Lạc',
    lat: 10.0088,
    lng: 105.0884,
    keywords: ['tam quan', 'nguyễn trung trực', 'vĩnh lạc'],
  },
  {
    id: 'bv-kg',
    name: 'Bệnh viện Đa khoa Kiên Giang',
    area: 'Vĩnh Hiệp',
    lat: 9.9862,
    lng: 105.1065,
    keywords: ['bệnh viện', 'đa khoa', 'ung bướu', 'mai thị hồng hạnh'],
  },
  {
    id: 'lan-bien',
    name: 'KĐT Lấn Biển Rạch Giá (Tây Bắc)',
    area: 'Vĩnh Quang',
    lat: 10.0221,
    lng: 105.0695,
    keywords: ['lấn biển', 'tây bắc', 'vĩnh quang', 'phạm hùng'],
  },
  {
    id: 'phu-cuong',
    name: 'KĐT Phú Cường, An Hòa',
    area: 'An Hòa',
    lat: 9.9788,
    lng: 105.0955,
    keywords: ['phú cường', 'an hòa', 'vòng xoay phan thị ràng'],
  },
  {
    id: 'coopmart',
    name: 'Co.opmart Rạch Giá (Nguyễn Trung Trực)',
    area: 'Vĩnh Bảo',
    lat: 9.9961,
    lng: 105.0952,
    keywords: ['coopmart', 'co.opmart', 'siêu thị'],
  },
  {
    id: 'rach-soi',
    name: 'Chợ Rạch Sỏi / Bến xe Rạch Sỏi',
    area: 'Rạch Sỏi',
    lat: 9.9585,
    lng: 105.1214,
    keywords: ['rạch sỏi', 'bến xe', 'chợ rạch sỏi', 'cách mạng tháng 8'],
  },
  {
    id: 'san-bay',
    name: 'Cảng hàng không Rạch Giá',
    area: 'Vĩnh Lợi',
    lat: 9.9502,
    lng: 105.1342,
    keywords: ['sân bay', 'cảng hàng không', 'vĩnh lợi'],
  },
  {
    id: 'an-binh',
    name: 'Phường An Bình (Cống Kinh Cụt)',
    area: 'An Bình',
    lat: 9.9742,
    lng: 105.1112,
    keywords: ['an bình', 'kinh cụt', 'đống đa'],
  },
  {
    id: 'minh-luong',
    name: 'Khu vực Minh Lương - Châu Thành',
    area: 'Châu Thành',
    lat: 9.9082,
    lng: 105.1615,
    keywords: ['minh lương', 'châu thành', 'tắc cậu'],
  },
  {
    id: 'hon-dat',
    name: 'Cửa ngõ Mỹ Lâm - Hòn Đất',
    area: 'Hòn Đất',
    lat: 10.0955,
    lng: 104.9962,
    keywords: ['mỹ lâm', 'hòn đất', 'sóc xoài'],
  },
];

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function matchRachGiaLandmark(address: string): RachGiaLandmark | null {
  const lower = address.trim().toLowerCase();
  if (!lower) return null;
  for (const lm of RACH_GIA_LANDMARKS) {
    if (lower.includes(lm.name.toLowerCase())) return lm;
    if (lm.keywords.some((kw) => lower.includes(kw))) return lm;
  }
  return null;
}

export function estimateRachGiaDistanceKm(pickup: string, dropoff: string): number | null {
  const from = matchRachGiaLandmark(pickup);
  const to = matchRachGiaLandmark(dropoff);
  if (!from || !to) return null;
  if (from.id === to.id) return 2;

  const R = 6371;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.lat)) *
      Math.cos(toRad(to.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightKm = R * c;
  // Apply 1.28 urban road factor for Rach Gia bridges & canals
  const roadKm = Math.round(straightKm * 1.28);
  return Math.min(40, Math.max(1, roadKm));
}
