# Spesifikasi Keselamatan Firestore (Phase 0: Payload-First Security TDD)

## 1. Invarian Data
1. Pengguna mesti log masuk melalui Google Sign-In dengan e-mel disahkan (`email_verified == true`).
2. Pengguna baharu tidak boleh melantik diri sendiri sebagai `admin` atau `guru` (kecuali e-mel admin permulaan `frachel16x@gmail.com`); pendaftaran kendiri dihadkan kepada peranan `lihat`.
3. Hanya `admin` boleh menukar peranan pengguna lain, menyunting atau memadam rekod milik guru lain, dan memadam log atau semua data contoh.
4. `guru` hanya boleh mencipta rekod dengan `createdBy == request.auth.uid` dan hanya boleh menyunting/memadam rekod milik sendiri.
5. Pengguna `lihat` (pentadbir sekolah) hanya mempunyai akses bacaan dan tidak dibenarkan mencipta, menyunting atau memadam mana-mana dokumen domain.
6. Medan `createdBy`, `createdAt`, dan `schoolCode` adalah kekal selepas penciptaan; cap masa `createdAt` dan `updatedAt` mesti sepadan dengan `request.time`.
7. Tiada medan bayangan (shadow fields) dibenarkan; semua saiz rentetan dan jenis data disemak secara ketat.

## 2. "Dirty Dozen" Payload Ujian Penolakan (Mesti Ditolak dengan PERMISSION_DENIED)
1. **Self-Admin Escalation**: Pengguna biasa cuba mencipta `/users/{uid}` dengan `role: "admin"`.
2. **Role Tampering**: Pengguna `guru` cuba mengemas kini `role` sendiri dalam `/users/{uid}` kepada `"admin"`.
3. **Unverified Email Write**: Pengguna tanpa `email_verified == true` cuba mencipta dokumen `/murid/{id}`.
4. **Viewer Mutation**: Pengguna berperanan `lihat` cuba mencipta rekod `/program/{id}`.
5. **Cross-Owner Edit**: Pengguna `guru` A cuba menyunting dokumen `/murid/{id}` yang dicipta oleh `guru` B.
6. **Cross-Owner Delete**: Pengguna `guru` A cuba memadam dokumen `/kewangan/{id}` milik `guru` B.
7. **Shadow Field Injection**: Guru cuba mencipta `/murid/{id}` dengan medan tambahan tidak sah seperti `noIC: "090101120001"` atau `isVerified: true`.
8. **CreatedBy Spoofing**: Guru A cuba mencipta `/program/{id}` dengan `createdBy: "uid_guru_B"`.
9. **Timestamp Forgery**: Guru cuba mencipta `/kewangan/{id}` dengan `createdAt` palsu yang bukan `request.time`.
10. **ID Poisoning**: Pengguna cuba menulis dokumen dengan ID melebihi 128 aksara atau aksara tidak sah seperti `../admin`.
11. **Oversized String DoW**: Pengguna cuba memasukkan nama murid sepanjang 5,000 aksara ke dalam `/murid/{id}`.
12. **PII Read Leak**: Pengguna bukan admin cuba membaca (`get`) profil `/users/{otherUid}` milik pengguna lain.
