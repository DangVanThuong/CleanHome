export async function runSeed(conn) {
  await conn.beginTransaction();
  try {
    await conn.execute(
      `INSERT INTO staff_profiles (
         user_id, staff_code, full_name, phone, email,
         service_zone, specialties_json, experience_years,
         verification_status, work_status, is_accepting_jobs, joined_at
       )
       VALUES (
         2, 'STF-0001', 'Trần Nhân Viên', '0900000002', 'staff.seed@cleanhome.local',
         'Quận 1, Quận 3, Quận 7 - TP. Hồ Chí Minh',
         JSON_ARRAY('SVC-HOURLY-CLEAN', 'SVC-DEEP-CLEAN', 'SVC-SOFA-CLEAN'),
         3, 'VERIFIED', 'ACTIVE', 1, '2025-01-15'
       )
       ON DUPLICATE KEY UPDATE
         full_name = VALUES(full_name),
         service_zone = VALUES(service_zone),
         verification_status = 'VERIFIED',
         work_status = 'ACTIVE'`,
    );

    const [rows] = await conn.execute('SELECT id FROM staff_profiles WHERE staff_code = ?', [
      'STF-0001',
    ]);
    const staffId = rows[0].id;

    const [availCount] = await conn.execute(
      'SELECT COUNT(*) AS total FROM staff_availability WHERE staff_id = ?',
      [staffId],
    );
    if (Number(availCount[0].total) === 0) {
      for (const dayOfWeek of [1, 2, 3, 4, 5, 6]) {
        await conn.execute(
          `INSERT INTO staff_availability (
             staff_id, day_of_week, start_time, end_time, availability_status, note
           )
           VALUES (?, ?, '07:00:00', '17:00:00', 'AVAILABLE', 'Ca làm việc tiêu chuẩn Thứ 2 - Thứ 7')`,
          [staffId, dayOfWeek],
        );
      }
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
