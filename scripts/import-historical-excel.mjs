import Database from "better-sqlite3";
import path from "node:path";

const DB_PATH = process.env.SORATH_DB_PATH || path.join(process.cwd(), "data", "sorath.db");
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Exact 154 rows from attached Excel sheet "All Sales Items"
// Format: [orderId, businessDateDDMMYYYY, timeStr, product, unitPrice, qty, total, isFree, user, createdAt]
const RAW_ROWS = [
  ["944b92fd-7850-4132-954a-3d148373e5e3","08/12/2026","11:50 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-08T18:20:55.132+00:00"],
  ["944b92fd-7850-4132-954a-3d148373e5e3","08/12/2026","11:50 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-08T18:20:55.129+00:00"],
  ["09c84625-25a7-4e6d-a022-a266eb819788","08/12/2026","11:46 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-08T18:16:39.914+00:00"],
  ["d14442f2-d0b8-4bee-a669-2b6605a5b75d","08/12/2026","11:46 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-08T18:16:35.723+00:00"],
  ["8b2d98bc-53c2-440d-9fbb-7ec86f26041e","08/12/2026","11:40 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-08T18:10:33.087+00:00"],
  ["8b2d98bc-53c2-440d-9fbb-7ec86f26041e","08/12/2026","11:40 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-08T18:10:33.085+00:00"],
  ["eced9e1d-2df8-4ee0-b733-871367b4ba6d","08/12/2026","11:40 PM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-08T18:10:26.508+00:00"],
  ["3a99f3d2-3ddb-4cae-99c0-1a1592ea823b","08/12/2026","11:29 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-08T17:59:54.606+00:00"],
  ["52485775-30e7-403f-861d-f60890bc5b22","08/12/2026","11:20 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-08T17:50:53.197+00:00"],
  ["e2389286-bd86-4fc3-b3ff-b42480d7e8a9","08/12/2026","11:14 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-08T17:44:31.565+00:00"],
  ["a94671e5-7806-48c7-8fd4-45942e94de52","08/12/2026","11:12 PM","Thabdi Plate",80,2,160,"No","Jeel","2026-12-08T17:42:22.721+00:00"],
  ["2edbc744-c9a1-4129-aac5-5ae9b56f99e1","08/12/2026","11:08 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-08T17:38:20.848+00:00"],
  ["bab90b6f-618d-4c62-ac85-41446002833f","08/12/2026","11:07 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-08T17:37:10.021+00:00"],
  ["694906fe-f99e-447d-8ad1-7f80144578af","08/12/2026","11:04 PM","Thabdi Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-08T17:34:34.067+00:00"],
  ["0a10f2eb-cd1f-43b9-8b0d-97fb6ee7e878","08/12/2026","11:04 PM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-08T17:34:04.065+00:00"],
  ["f17a7854-6409-4630-8d7a-21c2289d4468","08/12/2026","11:01 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-08T17:31:46.327+00:00"],
  ["a205e92b-2d3f-4cf9-8d99-bfccae4eae5c","08/12/2026","10:56 PM","Special Khajur Doodh",90,2,180,"No","Jeel","2026-12-08T17:26:23.048+00:00"],
  ["7549670f-7ce7-46f4-bdc3-bbe53032b93c","08/12/2026","10:56 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-08T17:26:19.768+00:00"],
  ["b3f8ddb4-8ab3-4441-aab7-7c72a38da3e0","08/12/2026","10:24 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-08T16:54:47.651+00:00"],
  ["42647452-4a8b-42e1-b389-87db1213f1ae","08/12/2026","10:05 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-08T16:35:51.102+00:00"],
  ["2ddd392e-c148-4158-a66a-7a1fdf522ab4","08/12/2026","10:05 PM","Dry Fruits Khajur Doodh",70,2,140,"No","Jeel","2026-12-08T16:35:49.373+00:00"],
  ["0202be4e-b7b6-4609-838e-c0a0c4012a2a","08/12/2026","10:05 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-08T16:35:44.908+00:00"],
  ["575b2fb7-8e31-41d2-82f6-ecddf1ad7d84","08/12/2026","12:56 AM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-08T19:26:19.911+00:00"],
  ["77dcea2f-44ef-4a31-9175-6244e6808c55","08/12/2026","12:41 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-08T19:11:05.285+00:00"],
  ["c2849217-86ab-484e-8f2e-d085825a3d5a","08/12/2026","12:40 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-08T19:10:49.186+00:00"],
  ["9f79f925-3c89-4aaf-8326-e0693843745b","08/12/2026","12:30 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-08T19:00:38.68+00:00"],
  ["fd991b57-1d6f-4619-aa87-c06ebd218640","08/12/2026","12:12 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-08T18:42:19.959+00:00"],
  ["01d48dfe-ee79-4bc3-a585-bbe6cfb6b5bc","08/12/2026","12:07 AM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-08T18:37:06.501+00:00"],
  ["e07c8101-9b5b-4eae-944f-d04497c94915","08/12/2026","12:07 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-08T18:37:03.702+00:00"],
  ["e791fa7f-bbad-4c72-9a55-9c7079ba05d0","08/12/2026","12:06 AM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-08T18:36:54.875+00:00"],
  ["220cdfa4-6126-42e2-b83c-312caffe7531","08/12/2026","12:03 AM","Khajur Doodh",50,2,100,"No","Meet","2026-12-08T18:33:17.021+00:00"],
  ["24eb6a75-1ce1-4423-b20c-9d9b804df43c","08/12/2026","12:01 AM","Thabdi Khajur Doodh",60,1,60,"No","Meet","2026-12-08T18:31:23.782+00:00"],
  ["98b6c9f2-6629-4e7f-be7f-90af79f36b6d","07/12/2026","11:56 PM","Special Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-07T18:26:09.245+00:00"],
  ["ac2f411b-1044-4358-8108-129901f9c8d5","07/12/2026","11:49 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T18:19:17.713+00:00"],
  ["5414a381-a836-44f2-ba8e-c8c413247338","07/12/2026","11:43 PM","Special Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-07T18:13:52.345+00:00"],
  ["723a40f4-3710-459d-bada-91877e8ef566","07/12/2026","11:43 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T18:13:45.504+00:00"],
  ["dfe7db74-e12c-4300-a6d7-e828b60dcba7","07/12/2026","11:14 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-07T17:44:45.041+00:00"],
  ["d2ceace3-39c7-4b5c-8a26-03c6cb2e75d4","07/12/2026","11:14 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T17:44:35.702+00:00"],
  ["65326ae7-ce2d-4867-aa25-8cca3bcff37e","07/12/2026","11:14 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-07T17:44:24.915+00:00"],
  ["c6d3fbe5-d7ae-4790-b90e-af209a88e8e8","07/12/2026","11:08 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-07T17:38:49.59+00:00"],
  ["3f79179c-e0b5-482b-af9b-cdccdf26878f","07/12/2026","11:08 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T17:38:03.809+00:00"],
  ["97e61b9b-96ee-4027-aa4d-d08bc1b05fc1","07/12/2026","11:06 PM","Special Khajur Doodh",90,1,90,"No","Jeel","2026-12-07T17:36:21.429+00:00"],
  ["c951e41e-5b43-44d6-8d1a-b75a6ecc6a8d","07/12/2026","11:06 PM","Dry Fruits Khajur Doodh",70,2,140,"No","Jeel","2026-12-07T17:36:17.358+00:00"],
  ["48cfdb8e-5f93-4628-bfd0-dc1dbc4bdba0","07/12/2026","10:52 PM","Special Khajur Doodh",90,2,180,"No","Jeel","2026-12-07T17:22:59.103+00:00"],
  ["29cb37af-91dd-4f87-895d-da54bc5c0a51","07/12/2026","10:48 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T17:18:47.305+00:00"],
  ["17c37934-6151-47bd-be6f-7eb5add43c33","07/12/2026","10:47 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T17:17:05.657+00:00"],
  ["dee04baf-88dd-4873-839d-fa96497b1403","07/12/2026","10:41 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T17:11:56.962+00:00"],
  ["dee04baf-88dd-4873-839d-fa96497b1403","07/12/2026","10:41 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-07T17:11:56.959+00:00"],
  ["92191197-5813-4c85-9d04-cc17f9364672","07/12/2026","10:41 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-07T17:11:49.037+00:00"],
  ["7c87dd14-8d56-4dbb-955c-05e6351fc3fa","07/12/2026","10:41 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T17:11:47.219+00:00"],
  ["fb78f5ac-db4e-4f2d-b62d-c325eb7f285b","07/12/2026","10:31 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-07T17:01:52.008+00:00"],
  ["248be778-c62e-4b16-9e33-fe4f6b79777d","07/12/2026","10:31 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T17:01:48.07+00:00"],
  ["8e36158f-9aa1-4067-86fb-600f9f7e48df","07/12/2026","10:27 PM","Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-07T16:57:45.778+00:00"],
  ["3e761cb5-9507-4dd1-97f6-f3b6a6f5d4a7","07/12/2026","10:27 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T16:57:40.792+00:00"],
  ["f417c28a-75b2-4fb7-aae9-d11fe86ce2c5","07/12/2026","10:25 PM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-07T16:55:33.639+00:00"],
  ["b5fa4bff-2a36-4a3c-af76-7ce13475dcaa","07/12/2026","10:13 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-07T16:43:36.381+00:00"],
  ["526f3888-db26-4375-bebf-c68e40f2f21c","07/12/2026","10:13 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-07T16:43:22.217+00:00"],
  ["c08bd6eb-1f48-4dc4-980e-db16db87621c","07/12/2026","10:11 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-07T16:41:27.891+00:00"],
  ["48b40511-ad3e-4e45-b942-35849d4e209b","07/12/2026","10:08 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T16:38:12.555+00:00"],
  ["7f8817d1-9859-4b28-a9d8-e9a3e4253dd1","07/12/2026","9:57 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-07T16:27:42.204+00:00"],
  ["82a534e4-4bd2-474e-af89-e94eed8984a5","07/12/2026","9:41 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T16:11:47.798+00:00"],
  ["5fd06933-38e0-4b92-819e-c527da298ef3","07/12/2026","9:40 PM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-07T16:10:19.961+00:00"],
  ["0967bfbd-26df-4ecf-a353-775ea26d6a6f","07/12/2026","9:40 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-07T16:10:16.679+00:00"],
  ["9def1656-9a08-4790-91c8-f09b05891687","07/12/2026","9:17 PM","Thabdi Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-07T15:47:11.301+00:00"],
  ["4d3efc1b-dec7-499b-bdab-3e136e61726d","07/12/2026","9:13 PM","Special Khajur Doodh",90,1,90,"No","Jeel","2026-12-07T15:43:27.96+00:00"],
  ["876598c3-f2cc-4e35-810f-2afbb68f64a0","07/12/2026","9:10 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-07T15:40:59.162+00:00"],
  ["47d6cc84-25e9-43df-b5af-59ffc65b9335","07/12/2026","9:08 PM","Special Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-07T15:38:28.101+00:00"],
  ["57c91f8a-2ca0-4092-b3f6-b8f620ca8ad4","07/12/2026","9:07 PM","Special Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-07T15:37:51.441+00:00"],
  ["95183e41-182c-480d-ba1f-20f68ac3d2a0","07/12/2026","3:04 AM","Dry Fruits Khajur Doodh",70,1,70,"No","Meet","2026-12-07T21:34:38.364+00:00"],
  ["95183e41-182c-480d-ba1f-20f68ac3d2a0","07/12/2026","3:04 AM","Khajur Doodh",50,1,50,"No","Meet","2026-12-07T21:34:38.363+00:00"],
  ["d4ffe142-7311-488a-91b1-9159364650c0","07/12/2026","12:21 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-07T18:51:07.943+00:00"],
  ["d4ffe142-7311-488a-91b1-9159364650c0","07/12/2026","12:21 AM","Khajur Doodh",50,3,150,"No","Jeel","2026-12-07T18:51:07.942+00:00"],
  ["05b58471-98ce-4e48-9728-e75a7d29e43b","07/12/2026","12:17 AM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-07T18:47:37.3+00:00"],
  ["82d91372-6e12-40d6-98d5-100076e0262e","07/12/2026","12:07 AM","Dry Fruits Khajur Doodh",70,2,140,"No","Jeel","2026-12-07T18:37:10.022+00:00"],
  ["15eea926-5466-44e9-a6e2-15ecb3ca03a5","06/12/2026","11:50 PM","Thabdi Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-06T18:20:06.415+00:00"],
  ["50c5cfcd-40b7-4c84-bea9-9f17b3166ccc","06/12/2026","11:47 PM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-06T18:17:28.062+00:00"],
  ["6cb130fa-f680-4edc-98a1-444bf341f707","06/12/2026","11:43 PM","Thabdi Khajur Doodh",0,2,0,"Yes","Jeel","2026-12-06T18:13:11.004+00:00"],
  ["1d262be4-b9dd-40b6-b5be-08b9a832f12e","06/12/2026","11:30 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T18:00:08.054+00:00"],
  ["90d9ede7-6366-4536-9c67-2919a9602e2a","06/12/2026","11:25 PM","Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-06T17:55:53.663+00:00"],
  ["c4e3a4c5-0c6e-49f1-b045-c05054f90322","06/12/2026","11:17 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T17:47:12.621+00:00"],
  ["c17b994e-23db-4069-9d47-50f09be76961","06/12/2026","11:15 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-06T17:45:08.205+00:00"],
  ["a03a8e53-ea54-429e-bad3-bfccc75d14d9","06/12/2026","11:14 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T17:44:29.907+00:00"],
  ["a03a8e53-ea54-429e-bad3-bfccc75d14d9","06/12/2026","11:14 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T17:44:29.904+00:00"],
  ["efd7956e-bac5-40a4-bedf-c3db066910c8","06/12/2026","11:07 PM","Thabdi Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-06T17:37:47.949+00:00"],
  ["d060baf6-e928-4c74-98c4-604cf5115872","06/12/2026","11:05 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T17:35:32.045+00:00"],
  ["d060baf6-e928-4c74-98c4-604cf5115872","06/12/2026","11:05 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T17:35:32.045+00:00"],
  ["fe49e0b5-a399-4e43-9c96-20cc340a7fcb","06/12/2026","11:05 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T17:35:15.577+00:00"],
  ["fe49e0b5-a399-4e43-9c96-20cc340a7fcb","06/12/2026","11:05 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T17:35:15.577+00:00"],
  ["16d0425d-ecad-42e8-aab3-3933346f45b4","06/12/2026","11:05 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T17:35:09.493+00:00"],
  ["70caaf30-9503-4b3e-a7fb-ef6dfb7fe852","06/12/2026","10:58 PM","Thabdi Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-06T17:28:34.092+00:00"],
  ["70caaf30-9503-4b3e-a7fb-ef6dfb7fe852","06/12/2026","10:58 PM","Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-06T17:28:34.091+00:00"],
  ["49c60123-9192-4e43-87ac-39a82212b3ab","06/12/2026","10:56 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T17:26:53.335+00:00"],
  ["09327596-2312-4ef2-8550-79a4d884f48f","06/12/2026","10:56 PM","Thabdi Khajur Doodh",60,4,240,"No","Jeel","2026-12-06T17:26:21.784+00:00"],
  ["2d535265-7e22-4467-ba75-6f1754aa1ea6","06/12/2026","10:56 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T17:26:12.465+00:00"],
  ["e6eb4a86-a917-4192-86a8-014d7d7b4e76","06/12/2026","10:40 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T17:10:53.891+00:00"],
  ["80fd93a6-af4b-46b6-b051-92244a6b741c","06/12/2026","10:40 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-06T17:10:52.464+00:00"],
  ["cdf0069d-3ee8-49d7-9b35-a2dcfefc0102","06/12/2026","10:32 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-06T17:02:31.387+00:00"],
  ["ff12590f-1aed-406c-b6e2-44e6cb051e81","06/12/2026","10:32 PM","Special Khajur Doodh",90,1,90,"No","Jeel","2026-12-06T17:02:15.637+00:00"],
  ["a614858e-6532-4de4-91d3-b95b03a6654e","06/12/2026","10:26 PM","Special Khajur Doodh",90,1,90,"No","Jeel","2026-12-06T16:56:36.285+00:00"],
  ["d3bf3460-dff3-4715-8e0a-ac9d7472b02d","06/12/2026","10:22 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T16:52:20.865+00:00"],
  ["15f79183-58fb-4dfb-95f3-e5d6900d31b0","06/12/2026","10:18 PM","Khajur Doodh",50,3,150,"No","Jeel","2026-12-06T16:48:25.246+00:00"],
  ["cd5ef257-1495-4b6b-8013-f2b0e112ae0c","06/12/2026","10:06 PM","Special Khajur Doodh",90,5,450,"No","Jeel","2026-12-06T16:36:41.578+00:00"],
  ["0570eea2-46a2-4f22-a0f8-172fd9b79f90","06/12/2026","9:56 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-06T16:26:45.745+00:00"],
  ["0e081b1b-8b6f-48f3-98d3-e89054ed6abe","06/12/2026","9:48 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T16:18:34.24+00:00"],
  ["0e081b1b-8b6f-48f3-98d3-e89054ed6abe","06/12/2026","9:48 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T16:18:34.239+00:00"],
  ["f5087197-96c1-4928-992b-8f903bb0f8e6","06/12/2026","9:48 PM","Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-06T16:18:21.475+00:00"],
  ["867f6e72-573d-4905-91c8-acdd803cd2da","06/12/2026","9:45 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T16:15:09.708+00:00"],
  ["df328bae-a9d8-4254-b2d7-6456d36edaac","06/12/2026","9:44 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T16:14:16.04+00:00"],
  ["5da1f636-ad04-4bd8-b4d9-36662a3ab9ea","06/12/2026","9:44 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-06T16:14:05.73+00:00"],
  ["4dbc91fa-72dc-4730-b7d5-887c1fb2ea14","06/12/2026","9:41 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T16:11:12.834+00:00"],
  ["20a4e613-7858-431c-85d8-506170a15cbe","06/12/2026","9:36 PM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-06T16:06:47.123+00:00"],
  ["71484dca-73a9-4526-9978-38b363904f58","06/12/2026","9:29 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T15:59:04.52+00:00"],
  ["b0b9302b-39e6-4b89-8873-5e17bfef7562","06/12/2026","9:29 PM","Khajur Doodh",50,5,250,"No","Jeel","2026-12-06T15:59:02.624+00:00"],
  ["5566ff47-b6e0-4960-b30c-439feefa44d7","06/12/2026","9:22 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-06T15:52:56.063+00:00"],
  ["5566ff47-b6e0-4960-b30c-439feefa44d7","06/12/2026","9:22 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-06T15:52:56.062+00:00"],
  ["ab6a497d-62b3-49d3-bf9d-599ea3409708","06/12/2026","9:16 PM","Dry Fruits Khajur Doodh",70,3,210,"No","Jeel","2026-12-06T15:46:35.827+00:00"],
  ["21af11e8-b85c-4a71-b8d2-d93e715e4c80","06/12/2026","9:12 PM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-06T15:42:28.816+00:00"],
  ["12cac745-0a1d-440b-b0ea-a57d4e1cc6fb","06/12/2026","8:58 PM","Thabdi Plate",80,1,80,"No","Jeel","2026-12-06T15:28:26.091+00:00"],
  ["12cac745-0a1d-440b-b0ea-a57d4e1cc6fb","06/12/2026","8:58 PM","Special Khajur Doodh",90,1,90,"No","Jeel","2026-12-06T15:28:26.09+00:00"],
  ["7040847e-3bf8-43e6-af85-b38970fe753b","06/12/2026","8:58 PM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-06T15:28:20.483+00:00"],
  ["e557febd-0405-49ec-b921-a418fe5b1a75","06/12/2026","1:03 AM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-06T19:33:34.565+00:00"],
  ["aeb5decd-34c3-4562-a3d6-525237b91d71","06/12/2026","1:03 AM","Thabdi Plate",80,1,80,"No","Jeel","2026-12-06T19:33:31.683+00:00"],
  ["a9b6ffe5-a136-42fa-8bdc-6e4424b99b42","06/12/2026","12:43 AM","Khajur Doodh",50,4,200,"No","Jeel","2026-12-06T19:13:18.513+00:00"],
  ["b6545a15-6bd6-4b5c-a357-a1cbee47853b","06/12/2026","12:18 AM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-06T18:48:51.985+00:00"],
  ["c80abcea-3d72-40f4-bbf3-25def192aa06","06/12/2026","12:18 AM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-06T18:48:49.936+00:00"],
  ["ea4d12f0-3061-4ac6-9dad-984421af8632","06/12/2026","12:13 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T18:43:33.17+00:00"],
  ["2cfd24c5-ea69-4152-9498-56a32e6f29f6","06/12/2026","12:13 AM","Khajur Doodh",50,3,150,"No","Jeel","2026-12-06T18:43:30.133+00:00"],
  ["9ae5ce68-8737-4346-894c-20df15854e99","06/12/2026","12:13 AM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-06T18:43:25.912+00:00"],
  ["9ae5ce68-8737-4346-894c-20df15854e99","06/12/2026","12:13 AM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-06T18:43:25.911+00:00"],
  ["a8c98a9b-4e0d-48ac-b7b2-caa34df46051","06/12/2026","12:05 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-06T18:35:16.602+00:00"],
  ["543fcfae-ee7e-4105-b1e9-549b918f64a0","06/12/2026","12:05 AM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-06T18:35:11.602+00:00"],
  ["543fcfae-ee7e-4105-b1e9-549b918f64a0","06/12/2026","12:05 AM","Khajur Doodh",50,2,100,"No","Jeel","2026-12-06T18:35:11.6+00:00"],
  ["6a06e8cf-c23b-4451-9ce4-7b27146036bd","05/12/2026","11:59 PM","Dry Fruits Khajur Doodh",70,2,140,"No","Jeel","2026-12-05T18:29:18.695+00:00"],
  ["920a3ef4-0a17-43d9-b92f-e8322bbb7701","05/12/2026","11:51 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-05T18:21:59.408+00:00"],
  ["ae712dac-52b8-4515-854a-c61f355a89f6","05/12/2026","11:48 PM","Thabdi Khajur Doodh",60,2,120,"No","Jeel","2026-12-05T18:18:58.804+00:00"],
  ["51ddbc0d-dc09-4201-a222-7e79d4055ffb","05/12/2026","11:48 PM","Dry Fruits Khajur Doodh",70,2,140,"No","Jeel","2026-12-05T18:18:53.182+00:00"],
  ["5b774885-47c6-4287-b30c-27e707abc6ac","05/12/2026","11:42 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-05T18:12:33.224+00:00"],
  ["d258d50f-43e2-426e-b5ad-657063322215","05/12/2026","10:33 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-05T17:03:14.812+00:00"],
  ["d258d50f-43e2-426e-b5ad-657063322215","05/12/2026","10:33 PM","Dry Fruits Khajur Doodh",70,2,140,"No","Jeel","2026-12-05T17:03:14.812+00:00"],
  ["d258d50f-43e2-426e-b5ad-657063322215","05/12/2026","10:33 PM","Khajur Doodh",50,3,150,"No","Jeel","2026-12-05T17:03:14.811+00:00"],
  ["00fb4c1b-38b1-480c-bea3-f1d329c6b6d2","05/12/2026","10:17 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-05T16:47:18.069+00:00"],
  ["b21990b4-582a-4235-917e-2397cc67ab71","05/12/2026","10:07 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-05T16:37:11.594+00:00"],
  ["7fecde4d-9e38-410d-b9b0-8317450be35f","05/12/2026","9:47 PM","Special Khajur Doodh",0,3,0,"Yes","Jeel","2026-12-05T16:17:09.63+00:00"],
  ["8a59c08e-9b3f-4d59-b181-8c4169647bd8","05/12/2026","9:43 PM","Special Khajur Doodh",0,9,0,"Yes","Jeel","2026-12-05T16:13:36.755+00:00"],
  ["014390b8-14b4-4e8b-b577-39777346da39","05/12/2026","4:01 PM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-05T10:31:35.404+00:00"],
  ["014390b8-14b4-4e8b-b577-39777346da39","05/12/2026","4:01 PM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-05T10:31:35.403+00:00"],
  ["3abd8fd8-3da2-41a8-b29b-a497eaa4d19f","05/12/2026","4:01 PM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-05T10:31:26.824+00:00"],
  ["ddeb1986-0399-4b03-bd70-324b8c7d9503","05/12/2026","12:34 AM","Dry Fruits Khajur Doodh",70,2,140,"No","Jeel","2026-12-05T19:04:15.401+00:00"],
  ["40a58e4d-d598-4b1b-8e76-0d5cc94167ff","05/12/2026","12:34 AM","Khajur Doodh",50,3,150,"No","Jeel","2026-12-05T19:04:08.006+00:00"],
  ["d272453e-d7b3-429a-84d4-06a5d7f008d2","05/12/2026","12:26 AM","Special Khajur Doodh",0,1,0,"Yes","Jeel","2026-12-05T18:56:16.557+00:00"],
  ["0fdca46d-aaca-4dc7-b269-652b9015fb65","05/12/2026","12:15 AM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-05T18:45:54.533+00:00"],
  ["b55642d4-0de6-4b67-9672-a22071c82cb5","05/12/2026","12:07 AM","Dry Fruits Khajur Doodh",70,1,70,"No","Jeel","2026-12-05T18:37:20.201+00:00"],
  ["8ad45281-ac47-42d0-9b4b-4496e14b2841","05/12/2026","12:07 AM","Thabdi Khajur Doodh",60,1,60,"No","Jeel","2026-12-05T18:37:16.439+00:00"],
  ["7e501fb8-540a-49c5-b058-f566e26f7f9c","05/12/2026","12:03 AM","Khajur Doodh",50,1,50,"No","Jeel","2026-12-05T18:33:37.382+00:00"]
];

function toIsoDate(ddmmyyyy) {
  const [dd, mm, yyyy] = ddmmyyyy.split("/");
  return `${yyyy}-${mm}-${dd}`;
}

const PRODUCT_NAME_MAP = {
  "Khajur Doodh": "Khajur Doodh",
  "Thabdi Khajur Doodh": "Khajur Thabdi Doodh",
  "Dry Fruits Khajur Doodh": "Khajur Dry Fruits Doodh",
  "Special Khajur Doodh": "Special Khajur Doodh",
  "Thabdi Plate": "Thabdi Plate",
};

const products = db.prepare("SELECT id, name FROM products").all();
const prodIdByName = new Map(products.map((p) => [p.name, p.id]));

// Group rows by Order ID
const ordersMap = new Map();
for (const row of RAW_ROWS) {
  const [rawOrderId, dateDDMM, , productName, unitPrice, qty, lineTotal, isFree, user, createdAt] = row;
  const businessDate = toIsoDate(dateDDMM);
  if (!ordersMap.has(rawOrderId)) {
    ordersMap.set(rawOrderId, {
      rawOrderId,
      businessDate,
      user,
      createdAt,
      items: [],
    });
  }
  const order = ordersMap.get(rawOrderId);
  if (createdAt < order.createdAt) {
    order.createdAt = createdAt;
  }
  order.items.push({
    productName,
    mappedName: PRODUCT_NAME_MAP[productName] || productName,
    unitPrice,
    qty,
    lineTotal,
    isFree: isFree === "Yes",
  });
}

// Group orders by Business Date
const byBizDate = new Map();
for (const ord of ordersMap.values()) {
  if (!byBizDate.has(ord.businessDate)) byBizDate.set(ord.businessDate, []);
  byBizDate.get(ord.businessDate).push(ord);
}

const tx = db.transaction(() => {
  let importedOrders = 0;
  let importedItems = 0;

  for (const [bizDate, orders] of Array.from(byBizDate.entries()).sort()) {
    const compact = bizDate.replace(/-/g, "");
    const sessionId = `SES-${compact}-HIST`;

    orders.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const openedAt = orders[0].createdAt;
    const closedAt = orders[orders.length - 1].createdAt;

    const existingSession = db
      .prepare("SELECT id FROM counter_sessions WHERE id = ?")
      .get(sessionId);

    let sessionCashSales = 0;
    for (const o of orders) {
      sessionCashSales += o.items.reduce((s, i) => s + i.lineTotal, 0);
    }

    if (!existingSession) {
      const origReport = {
        session_id: sessionId,
        business_date: bizDate,
        opened_at: openedAt,
        closed_at: closedAt,
        opening_cash: 0,
        total_orders: orders.length,
        completed_orders: orders.length,
        cancelled_orders: 0,
        gross_sales: sessionCashSales,
        total_discounts: 0,
        net_sales: sessionCashSales,
        cash_sales: sessionCashSales,
        upi_sales: 0,
        cash_refunds: 0,
        upi_refunds: 0,
        cash_expenses: 0,
        upi_expenses: 0,
        cash_added: 0,
        cash_withdrawn: 0,
        expected_closing_cash: sessionCashSales,
        actual_closing_cash: sessionCashSales,
        cash_difference: 0,
      };

      db.prepare(
        `INSERT INTO counter_sessions (
          id, business_date, status, opened_at, closed_at,
          opening_cash, actual_closing_cash, expected_closing_cash, cash_difference,
          opening_notes, closing_notes, original_closing_report_json, has_late_adjustments, created_at
        ) VALUES (?, ?, 'closed', ?, ?, 0, ?, ?, 0, 'Migrated from Sorath Excel', 'Historical session imported from Excel', ?, 0, ?)`
      ).run(
        sessionId,
        bizDate,
        openedAt,
        closedAt,
        sessionCashSales,
        sessionCashSales,
        JSON.stringify(origReport),
        openedAt
      );
    }

    let seq = 1;
    for (const o of orders) {
      const clientReqId = `excel-${o.rawOrderId}`;
      const exists = db
        .prepare("SELECT id FROM orders WHERE client_request_id = ?")
        .get(clientReqId);
      if (exists) {
        seq++;
        continue;
      }

      const orderId = `ORD-${compact}-${String(seq).padStart(4, "0")}-IMP`;
      seq++;
      const total = o.items.reduce((s, i) => s + i.lineTotal, 0);
      const hasFree = o.items.some((i) => i.isFree);
      const notes = `Imported from Excel • User: ${o.user}${hasFree ? " • Includes Free Item" : ""}`;

      db.prepare(
        `INSERT INTO orders (
          id, client_request_id, counter_session_id, business_date, created_at,
          subtotal, discount, total, payment_method, status,
          is_late_entry, late_entry_reason, notes
        ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'Cash', 'completed', 0, NULL, ?)`
      ).run(orderId, clientReqId, sessionId, bizDate, o.createdAt, total, total, notes);

      const insertItem = db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, product_name, unit_price, quantity, line_total
        ) VALUES (?, ?, ?, ?, ?, ?)`
      );

      for (const item of o.items) {
        const productId = prodIdByName.get(item.mappedName) ?? 1;
        insertItem.run(
          orderId,
          productId,
          item.productName,
          item.unitPrice,
          item.qty,
          item.lineTotal
        );
        importedItems++;
      }
      importedOrders++;
    }
  }

  db.prepare(
    `INSERT INTO audit_logs (
      entity_type, entity_id, action, details_json, is_late_entry, reason, created_at
    ) VALUES ('migration', 'excel-import', 'historical_excel_imported', ?, 0, 'Migrated historical orders from Sorath Excel export', ?)`
  ).run(
    JSON.stringify({ importedOrders, importedItems }),
    new Date().toISOString()
  );

  return { importedOrders, importedItems };
});

const result = tx();
console.log("Import complete:", result);
