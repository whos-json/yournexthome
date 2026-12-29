// Openly licensed photos of each town, chosen by eye from Wikimedia Commons. The author and licence are shown in the app.
var ESTATES = { towns: {
  "ANG MO KIO": [
    {"file":"Ang Mo Kio Court HDB housing project.jpg","src":"d/d8/Ang_Mo_Kio_Court_HDB_housing_project.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"}],
  "BEDOK": [
    {"file":"Block 32 New Upper Changi Road 16-05-2024.jpg","src":"1/1a/Block_32_New_Upper_Changi_Road_16-05-2024.jpg","by":"LN9267","licence":"CC BY-SA 4.0"}],
  "BISHAN": [
    {"file":"Bishan-SG.JPG","src":"a/a8/Bishan-SG.JPG","by":"mailer_diablo","licence":"CC BY-SA 3.0"}],
  "BUKIT BATOK": [
    {"file":"Housing and Development Board flats, Bukit Batok West Avenue 5, Singapore - 20050528.jpg","src":"5/5f/Housing_and_Development_Board_flats%2C_Bukit_Batok_West_Avenue_5%2C_Singapore_-_20050528.jpg","by":"Huaiwei","licence":"CC BY-SA 2.5"}],
  "BUKIT MERAH": [
    {"file":"Blocks 21 and 22 at Redhill Close estate in Singapore.jpg","src":"3/39/Blocks_21_and_22_at_Redhill_Close_estate_in_Singapore.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"}],
  "BUKIT PANJANG": [
    {"file":"Bukit Panjang (27).jpg","src":"c/cd/Bukit_Panjang_(27).jpg","by":"Lanneixi","licence":"CC BY-SA 4.0"},
    {"file":"Bukit Panjang (30).jpg","src":"2/26/Bukit_Panjang_(30).jpg","by":"Lanneixi","licence":"CC BY-SA 4.0"},
    {"file":"Bukit Panjang (28).jpg","src":"4/4d/Bukit_Panjang_(28).jpg","by":"Lanneixi","licence":"CC BY-SA 4.0"}],
  "CENTRAL AREA": [
    {"file":"Singapore The Pinnacle@Duxton 01.jpg","src":"d/d8/Singapore_The_Pinnacle%40Duxton_01.jpg","by":"Zairon","licence":"CC BY-SA 4.0"},
    {"file":"Singapore The Pinnacle@Duxton 06.jpg","src":"5/5f/Singapore_The_Pinnacle%40Duxton_06.jpg","by":"Zairon","licence":"CC BY-SA 4.0"},
    {"file":"Block 34 in Upper Cross Street (21193697550).jpg","src":"3/3c/Block_34_in_Upper_Cross_Street_(21193697550).jpg","by":"Nicolas Lannuzel","licence":"CC BY-SA 2.0"}],
  "CHOA CHU KANG": [
    {"file":"View of HDBs in Choa Chu Kang 202501.jpg","src":"0/0c/View_of_HDBs_in_Choa_Chu_Kang_202501.jpg","by":"33Loading","licence":"CC BY-SA 4.0"},
    {"file":"Sunshine Gardens project.jpg","src":"c/cb/Sunshine_Gardens_project.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"}],
  "CLEMENTI": [
    {"file":"Clementi HDB.JPG","src":"6/66/Clementi_HDB.JPG","by":"Terence","licence":"CC BY 2.5"}],
  "GEYLANG": [
    {"file":"HDB flats on the Sims Avenue, Eunos (2025) - img 02.jpg","src":"8/85/HDB_flats_on_the_Sims_Avenue%2C_Eunos_(2025)_-_img_02.jpg","by":"Chainwit","licence":"CC BY 4.0"}],
  "HOUGANG": [
    {"file":"Hougang HDB 3.JPG","src":"4/4b/Hougang_HDB_3.JPG","by":"Terence Ong","licence":"CC BY 2.5"}],
  "JURONG EAST": [
    {"file":"Jurong East Central.jpg","src":"4/4b/Jurong_East_Central.jpg","by":"Brhb25","licence":"CC BY-SA 4.0"},
    {"file":"Unnamed playground near Block 301 HDB Jurong East - 2022-05-01.jpg","src":"7/7a/Unnamed_playground_near_Block_301_HDB_Jurong_East_-_2022-05-01.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"}],
  "JURONG WEST": [
    {"file":"HDB flats in Jurong West Central 2025.JPG","src":"d/d1/HDB_flats_in_Jurong_West_Central_2025.JPG","by":"Brhb25","licence":"CC BY-SA 4.0"},
    {"file":"Jurong West Park 2025.JPG","src":"4/47/Jurong_West_Park_2025.JPG","by":"Brhb25","licence":"CC BY-SA 4.0"}],
  "PASIR RIS": [
    {"file":"Seashell windows in Pasir Ris HDB block.jpg","src":"4/40/Seashell_windows_in_Pasir_Ris_HDB_block.jpg","by":"Aadam 55","licence":"CC BY-SA 4.0"}],
  "PUNGGOL": [
    {"file":"Waterway Terrace I HDB flats photographed from the rooftop of Waterway Terrace II.jpg","src":"4/40/Waterway_Terrace_I_HDB_flats_photographed_from_the_rooftop_of_Waterway_Terrace_II.jpg","by":"Aatu Dorochenko","licence":"CC BY-SA 4.0"},
    {"file":"Cove, Punggol Field.JPG","src":"a/a2/Cove%2C_Punggol_Field.JPG","by":"Deoma12","licence":"CC BY-SA 4.0"}],
  "QUEENSTOWN": [
    {"file":"HDBFlats-Queensway-Singapore-20090306.jpg","src":"b/b6/HDBFlats-Queensway-Singapore-20090306.jpg","by":"Kok Leng Yeo","licence":"CC BY 2.0"}],
  "SEMBAWANG": [
    {"file":"Sembawang 202406.jpg","src":"3/38/Sembawang_202406.jpg","by":"Fanz226","licence":"CC BY-SA 4.0"},
    {"file":"Sembawang 202406 2.jpg","src":"6/6f/Sembawang_202406_2.jpg","by":"Fanz226","licence":"CC BY-SA 4.0"}],
  "SENGKANG": [
    {"file":"Compassvale HDB.JPG","src":"2/25/Compassvale_HDB.JPG","by":"Terence Ong","licence":"CC BY 2.5"}],
  "SERANGOON": [
    {"file":"HDB flats in Singapore at Lorong Lew Lian 1.jpg","src":"4/4f/HDB_flats_in_Singapore_at_Lorong_Lew_Lian_1.jpg","by":"ProjectManhattan","licence":"CC BY-SA 3.0"},
    {"file":"HDB flats in Singapore at Lorong Lew Lian.jpg","src":"6/62/HDB_flats_in_Singapore_at_Lorong_Lew_Lian.jpg","by":"ProjectManhattan","licence":"CC BY-SA 3.0"}],
  "TAMPINES": [
    {"file":"Tampines Boulevard Park.jpg","src":"4/42/Tampines_Boulevard_Park.jpg","by":"DreamyBeluga","licence":"CC BY-SA 4.0"},
    {"file":"Tampines Boulevard Park 2026.jpg","src":"f/f4/Tampines_Boulevard_Park_2026.jpg","by":"Shroom lattes","licence":"CC BY-SA 4.0"}],
  "TOA PAYOH": [
    {"file":"Bidadari HDB flats nearly completed 20211207 134153.jpg","src":"b/ba/Bidadari_HDB_flats_nearly_completed_20211207_134153.jpg","by":"ZKang123","licence":"CC BY-SA 4.0"}],
  "WOODLANDS": [
    {"file":"HDB flats along Woodlands Avenue 4, Singapore.jpg","src":"e/eb/HDB_flats_along_Woodlands_Avenue_4%2C_Singapore.jpg","by":"Slivester","licence":"CC BY-SA 2.5"}],
  "YISHUN": [
    {"file":"Fishy building at khatib.jpg","src":"4/47/Fishy_building_at_khatib.jpg","by":"Nil not found","licence":"CC BY-SA 4.0"}]
}, landed: [
    {"file":"High End Housing at Toh Estate.jpg","src":"d/d5/High_End_Housing_at_Toh_Estate.jpg","by":"Amichaels2","licence":"CC BY-SA 4.0"},
    {"file":"Colorful shophouses in Koon Seng Road, Singapore.jpg","src":"c/c6/Colorful_shophouses_in_Koon_Seng_Road%2C_Singapore.jpg","by":"Basile Morin","licence":"CC BY-SA 4.0"},
    {"file":"Emerald Hill 17.JPG","src":"0/0d/Emerald_Hill_17.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Emerald Hill 9.JPG","src":"8/84/Emerald_Hill_9.JPG","by":"Terence Ong","licence":"CC BY 2.5"}],
  // The first page: real estates, each with the sales that belong to it. The price is always the latest one.
  heroes: [
    {"name":"Bukit Panjang","town":"BUKIT PANJANG","street":"","block":"","flat":"2 ROOM","file":"Bukit Panjang (27).jpg","src":"c/cd/Bukit_Panjang_(27).jpg","by":"Lanneixi","licence":"CC BY-SA 4.0"},
    {"name":"Choa Chu Kang","town":"CHOA CHU KANG","street":"","block":"","flat":"3 ROOM","file":"View of HDBs in Choa Chu Kang 202501.jpg","src":"0/0c/View_of_HDBs_in_Choa_Chu_Kang_202501.jpg","by":"33Loading","licence":"CC BY-SA 4.0"},
    {"name":"Block 34, Upper Cross Street","town":"CENTRAL AREA","street":"UPP CROSS ST","block":"^34$","flat":"3 ROOM","file":"Block 34 in Upper Cross Street (21193697550).jpg","src":"3/3c/Block_34_in_Upper_Cross_Street_(21193697550).jpg","by":"Nicolas Lannuzel","licence":"CC BY-SA 2.0"},
    {"name":"Bukit Batok West","town":"BUKIT BATOK","street":"BT BATOK WEST AVE","block":"","flat":"3 ROOM","file":"Housing and Development Board flats, Bukit Batok West Avenue 5, Singapore - 20050528.jpg","src":"5/5f/Housing_and_Development_Board_flats%2C_Bukit_Batok_West_Avenue_5%2C_Singapore_-_20050528.jpg","by":"Huaiwei","licence":"CC BY-SA 2.5"},
    {"name":"Waterway Terraces","town":"PUNGGOL","street":"PUNGGOL WALK","block":"^308","flat":"4 ROOM","file":"Waterway Terrace I HDB flats photographed from the rooftop of Waterway Terrace II.jpg","src":"4/40/Waterway_Terrace_I_HDB_flats_photographed_from_the_rooftop_of_Waterway_Terrace_II.jpg","by":"Aatu Dorochenko","licence":"CC BY-SA 4.0"},
    {"name":"Tampines North","town":"TAMPINES","street":"TAMPINES ST 6","block":"","flat":"4 ROOM","file":"Tampines Boulevard Park.jpg","src":"4/42/Tampines_Boulevard_Park.jpg","by":"DreamyBeluga","licence":"CC BY-SA 4.0"},
    {"name":"Queenstown","town":"QUEENSTOWN","street":"STIRLING RD","block":"","flat":"4 ROOM","file":"HDBFlats-Queensway-Singapore-20090306.jpg","src":"b/b6/HDBFlats-Queensway-Singapore-20090306.jpg","by":"Kok Leng Yeo","licence":"CC BY 2.0"},
    {"name":"Bidadari","town":"TOA PAYOH","street":"BIDADARI PK DR","block":"","flat":"4 ROOM","file":"Bidadari HDB flats nearly completed 20211207 134153.jpg","src":"b/ba/Bidadari_HDB_flats_nearly_completed_20211207_134153.jpg","by":"ZKang123","licence":"CC BY-SA 4.0"},
    {"name":"The Pinnacle@Duxton","town":"CENTRAL AREA","street":"CANTONMENT RD","block":"^1[A-G]$","flat":"4 ROOM","file":"Singapore The Pinnacle@Duxton 01.jpg","src":"d/d8/Singapore_The_Pinnacle%40Duxton_01.jpg","by":"Zairon","licence":"CC BY-SA 4.0"},
    {"name":"The Pinnacle@Duxton","town":"CENTRAL AREA","street":"CANTONMENT RD","block":"^1[A-G]$","flat":"5 ROOM","file":"Singapore The Pinnacle@Duxton 06.jpg","src":"5/5f/Singapore_The_Pinnacle%40Duxton_06.jpg","by":"Zairon","licence":"CC BY-SA 4.0"}]
};
if (typeof module !== 'undefined') module.exports = { ESTATES };
