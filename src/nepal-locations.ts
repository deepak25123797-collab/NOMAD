export const NEPAL_PROVINCES = [
  'Koshi Province','Madhesh Province','Bagmati Province','Gandaki Province','Lumbini Province','Karnali Province','Sudurpashchim Province'
] as const;

export const NEPAL_DISTRICTS: Record<(typeof NEPAL_PROVINCES)[number], string[]> = {
  'Koshi Province': ['Bhojpur','Dhankuta','Ilam','Jhapa','Khotang','Morang','Okhaldhunga','Panchthar','Sankhuwasabha','Solukhumbu','Sunsari','Taplejung','Terhathum','Udayapur'],
  'Madhesh Province': ['Bara','Dhanusha','Mahottari','Parsa','Rautahat','Sarlahi','Siraha','Saptari'],
  'Bagmati Province': ['Bhaktapur','Chitwan','Dhading','Dolakha','Kathmandu','Kavrepalanchok','Lalitpur','Makwanpur','Nuwakot','Ramechhap','Rasuwa','Sindhuli','Sindhupalchok'],
  'Gandaki Province': ['Baglung','Gorkha','Kaski','Lamjung','Manang','Mustang','Myagdi','Nawalpur','Parbat','Syangja','Tanahun'],
  'Lumbini Province': ['Arghakhanchi','Banke','Bardiya','Dang','Eastern Rukum','Gulmi','Kapilvastu','Parasi','Palpa','Pyuthan','Rolpa','Rupandehi'],
  'Karnali Province': ['Dailekh','Dolpa','Humla','Jajarkot','Jumla','Kalikot','Mugu','Salyan','Surkhet','Western Rukum'],
  'Sudurpashchim Province': ['Achham','Baitadi','Bajhang','Bajura','Dadeldhura','Darchula','Doti','Kanchanpur','Kailali']
};

export const ALL_NEPAL_DISTRICTS = Object.values(NEPAL_DISTRICTS).flat();
