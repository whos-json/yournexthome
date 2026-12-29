// Openly licensed photos of each town, chosen by eye from Wikimedia Commons. The author and licence are shown in the app.
var ESTATES = { towns: {
  "ANG MO KIO": [
    {"file":"Ang Mo Kio Court HDB housing project.jpg","src":"d/d8/Ang_Mo_Kio_Court_HDB_housing_project.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"}],
  "BEDOK": [
    {"file":"Bedok HDB 2.JPG","src":"9/90/Bedok_HDB_2.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Bedok HDB.JPG","src":"2/25/Bedok_HDB.JPG","by":"Terence Ong","licence":"CC BY 2.5"}],
  "BISHAN": [
    {"file":"Bishan-SG.JPG","src":"a/a8/Bishan-SG.JPG","by":"mailer_diablo","licence":"CC BY-SA 3.0"}],
  "BUKIT BATOK": [
    {"file":"Housing and Development Board flats, Bukit Batok West Avenue 5, Singapore - 20050528.jpg","src":"5/5f/Housing_and_Development_Board_flats%2C_Bukit_Batok_West_Avenue_5%2C_Singapore_-_20050528.jpg","by":"Huaiwei","licence":"CC BY-SA 2.5"}],
  "BUKIT MERAH": [
    {"file":"Redhill HDB new.JPG","src":"0/02/Redhill_HDB_new.JPG","by":"Terence Ong","licence":"CC BY 2.5"}],
  "BUKIT PANJANG": [
    {"file":"Bukit Panjang HDB 4.JPG","src":"b/b9/Bukit_Panjang_HDB_4.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Bukit Panjang HDB.JPG","src":"f/f1/Bukit_Panjang_HDB.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Bukit Panjang HDB 5.JPG","src":"e/e8/Bukit_Panjang_HDB_5.JPG","by":"Terence Ong","licence":"CC BY 2.5"}],
  "CENTRAL AREA": [
    {"file":"HDB flats at York Hill, Singapore (15030441057).jpg","src":"5/57/HDB_flats_at_York_Hill%2C_Singapore_(15030441057).jpg","by":"Nicolas Lannuzel","licence":"CC BY-SA 2.0"}],
  "CHOA CHU KANG": [
    {"file":"View of HDBs in Choa Chu Kang 202501.jpg","src":"0/0c/View_of_HDBs_in_Choa_Chu_Kang_202501.jpg","by":"33Loading","licence":"CC BY-SA 4.0"},
    {"file":"Sunshine Gardens project.jpg","src":"c/cb/Sunshine_Gardens_project.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"},
    {"file":"Block 108 Teck Whye Lane.jpg","src":"6/69/Block_108_Teck_Whye_Lane.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"}],
  "CLEMENTI": [
    {"file":"Clementi HDB.JPG","src":"6/66/Clementi_HDB.JPG","by":"Terence","licence":"CC BY 2.5"},
    {"file":"ClementiHDB.JPG","src":"6/69/ClementiHDB.JPG","by":"mailer_diablo","licence":"CC BY-SA 3.0"},
    {"file":"Clementi HDB 2.JPG","src":"b/b1/Clementi_HDB_2.JPG","by":"Terence","licence":"CC BY 2.5"}],
  "GEYLANG": [
    {"file":"Old Airport Road HDB Block 99.jpg","src":"d/dc/Old_Airport_Road_HDB_Block_99.jpg","by":"Orderinchaos","licence":"CC BY-SA 4.0"},
    {"file":"Old Airport Road HDB Block 95 sign.jpg","src":"c/cf/Old_Airport_Road_HDB_Block_95_sign.jpg","by":"Orderinchaos","licence":"CC BY-SA 4.0"}],
  "HOUGANG": [
    {"file":"Hougang HDB 2.JPG","src":"9/95/Hougang_HDB_2.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Hougang HDB 3.JPG","src":"4/4b/Hougang_HDB_3.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Hougang HDB 4.JPG","src":"a/af/Hougang_HDB_4.JPG","by":"Terence Ong","licence":"CC BY 2.5"}],
  "JURONG EAST": [
    {"file":"Jurong East Central.jpg","src":"4/4b/Jurong_East_Central.jpg","by":"Brhb25","licence":"CC BY-SA 4.0"},
    {"file":"Unnamed playground near Block 307 HDB Jurong East - 2022-05-01.jpg","src":"2/26/Unnamed_playground_near_Block_307_HDB_Jurong_East_-_2022-05-01.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"},
    {"file":"Unnamed playground near Block 301 HDB Jurong East - 2022-05-01.jpg","src":"7/7a/Unnamed_playground_near_Block_301_HDB_Jurong_East_-_2022-05-01.jpg","by":"Wzhkevin","licence":"CC BY-SA 4.0"}],
  "JURONG WEST": [
    {"file":"HDB flats in Jurong West Central 2025.JPG","src":"d/d1/HDB_flats_in_Jurong_West_Central_2025.JPG","by":"Brhb25","licence":"CC BY-SA 4.0"},
    {"file":"Jurong West Park 2025.JPG","src":"4/47/Jurong_West_Park_2025.JPG","by":"Brhb25","licence":"CC BY-SA 4.0"},
    {"file":"JurongwestHDB.JPG","src":"7/77/JurongwestHDB.JPG","by":"I luv erky at English Wikipedia","licence":"Public domain"}],
  "KALLANG/WHAMPOA": [
    {"file":"Kallang, Rochor, Dec 05.jpg","src":"1/1c/Kallang%2C_Rochor%2C_Dec_05.jpg","by":"Sengkang","licence":"Copyrighted free use"}],
  "PASIR RIS": [
    {"file":"Pasir Ris 16-05-2024(4).jpg","src":"a/a4/Pasir_Ris_16-05-2024(4).jpg","by":"LN9267","licence":"CC BY-SA 4.0"}],
  "PUNGGOL": [
    {"file":"Panorama view HDB at Punggol Waterway.jpg","src":"4/42/Panorama_view_HDB_at_Punggol_Waterway.jpg","by":"Deoma12","licence":"CC BY-SA 4.0"},
    {"file":"Waterway Terrace I HDB flats photographed from the rooftop of Waterway Terrace II.jpg","src":"4/40/Waterway_Terrace_I_HDB_flats_photographed_from_the_rooftop_of_Waterway_Terrace_II.jpg","by":"Aatu Dorochenko","licence":"CC BY-SA 4.0"},
    {"file":"Cove, Punggol Field.JPG","src":"a/a2/Cove%2C_Punggol_Field.JPG","by":"Deoma12","licence":"CC BY-SA 4.0"}],
  "QUEENSTOWN": [
    {"file":"Queenstown HDB.jpg","src":"8/87/Queenstown_HDB.jpg","by":"Terence Ong","licence":"CC BY 2.5"}],
  "SEMBAWANG": [
    {"file":"Sembawang 202406.jpg","src":"3/38/Sembawang_202406.jpg","by":"Fanz226","licence":"CC BY-SA 4.0"},
    {"file":"Sembawang Estate.jpg","src":"2/21/Sembawang_Estate.jpg","by":"Calvin Teo","licence":"CC BY-SA 3.0"},
    {"file":"Sembawang 202406 2.jpg","src":"6/6f/Sembawang_202406_2.jpg","by":"Fanz226","licence":"CC BY-SA 4.0"}],
  "SENGKANG": [
    {"file":"Compassvale HDB.JPG","src":"2/25/Compassvale_HDB.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Compassvale North Gate, Nov 05.JPG","src":"3/30/Compassvale_North_Gate%2C_Nov_05.JPG","by":"Sengkang","licence":"Copyrighted free use"},
    {"file":"Anchorvale Court, Nov 05.JPG","src":"5/51/Anchorvale_Court%2C_Nov_05.JPG","by":"Sengkang","licence":"Copyrighted free use"}],
  "SERANGOON": [
    {"file":"HDB flats in Singapore at Lorong Lew Lian.jpg","src":"6/62/HDB_flats_in_Singapore_at_Lorong_Lew_Lian.jpg","by":"ProjectManhattan","licence":"CC BY-SA 3.0"},
    {"file":"Serangoon North HDB.JPG","src":"1/11/Serangoon_North_HDB.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"HDB flats in Singapore at Lorong Lew Lian 1.jpg","src":"4/4f/HDB_flats_in_Singapore_at_Lorong_Lew_Lian_1.jpg","by":"ProjectManhattan","licence":"CC BY-SA 3.0"}],
  "TAMPINES": [
    {"file":"Tampines HDB 5.jpg","src":"b/be/Tampines_HDB_5.jpg","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Tampines HDB 4.JPG","src":"5/5d/Tampines_HDB_4.JPG","by":"Terence Ong","licence":"CC BY 2.5"},
    {"file":"Tampines HDB 9.JPG","src":"3/31/Tampines_HDB_9.JPG","by":"Terence Ong","licence":"CC BY 2.5"}],
  "TOA PAYOH": [
    {"file":"Toa Payoh - panoramio.jpg","src":"a/a7/Toa_Payoh_-_panoramio.jpg","by":"Qingwu Zhou (周庆武)","licence":"CC BY-SA 3.0"},
    {"file":"Toa Payoh Aerial Panorama.jpg","src":"1/1a/Toa_Payoh_Aerial_Panorama.jpg","by":"Bob T","licence":"CC BY-SA 4.0"}],
  "WOODLANDS": [
    {"file":"HDB flats along Woodlands Avenue 4, Singapore.jpg","src":"e/eb/HDB_flats_along_Woodlands_Avenue_4%2C_Singapore.jpg","by":"Slivester","licence":"CC BY-SA 2.5"}],
  "YISHUN": [
    {"file":"Yishun08.JPG","src":"5/58/Yishun08.JPG","by":"Genleorus","licence":"CC BY-SA 3.0"},
    {"file":"Yishun-SG.JPG","src":"f/ff/Yishun-SG.JPG","by":"mailer_diablo","licence":"CC BY-SA 3.0"}]
}, landed: [
    {"file":"High End Housing at Toh Estate.jpg","src":"d/d5/High_End_Housing_at_Toh_Estate.jpg","by":"Amichaels2","licence":"CC BY-SA 4.0"},
    {"file":"Properties at Toh Estate.jpg","src":"8/8f/Properties_at_Toh_Estate.jpg","by":"Amichaels2","licence":"CC BY-SA 4.0"},
    {"file":"Jalan Lada Puteh.JPG","src":"e/e3/Jalan_Lada_Puteh.JPG","by":"Terence","licence":"CC BY 2.5"},
    {"file":"Jalan Lada Puteh, Oct 06.JPG","src":"8/87/Jalan_Lada_Puteh%2C_Oct_06.JPG","by":"Sengkang","licence":"Copyrighted free use"}]
};
if (typeof module !== 'undefined') module.exports = { ESTATES };
