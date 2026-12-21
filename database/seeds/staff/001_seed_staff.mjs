function utcDate(offsetDays, hour, minute = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  date.setUTCHours(hour, minute, 0, 0);
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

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
         2, 'STF-0001', 'Trần Ngọc Anh', '0903124502', 'staff@cleanhome.local',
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

    const additionalStaff = [
      [
        4,
        'STF-0002',
        'Lê Thanh Sơn',
        '0903124504',
        'staff2@cleanhome.local',
        'Quận 1, Quận Bình Thạnh - TP. Hồ Chí Minh',
        5,
        '2024-08-20',
      ],
      [
        5,
        'STF-0003',
        'Nguyễn Phương Linh',
        '0903124505',
        'staff3@cleanhome.local',
        'Quận 3, Quận 5, Quận 10 - TP. Hồ Chí Minh',
        4,
        '2024-11-11',
      ],
      [
        6,
        'STF-0004',
        'Trần Quang Huy',
        '0903124506',
        'staff4@cleanhome.local',
        'Quận 2, Quận 7, TP. Thủ Đức',
        2,
        '2025-03-03',
      ],
    ];
    for (const [
      userId,
      code,
      fullName,
      phone,
      email,
      zone,
      experienceYears,
      joinedAt,
    ] of additionalStaff) {
      await conn.execute(
        `INSERT INTO staff_profiles (
          user_id, staff_code, full_name, phone, email, service_zone,
          specialties_json, experience_years, verification_status, work_status,
          is_accepting_jobs, joined_at
        ) VALUES (?, ?, ?, ?, ?, ?, JSON_ARRAY('SVC-HOURLY-CLEAN', 'SVC-DEEP-CLEAN'), ?, 'VERIFIED', 'ACTIVE', 1, ?)
        ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), service_zone = VALUES(service_zone), work_status = 'ACTIVE', is_accepting_jobs = 1`,
        [userId, code, fullName, phone, email, zone, experienceYears, joinedAt],
      );
    }

    const [allStaffRows] = await conn.execute(
      "SELECT id FROM staff_profiles WHERE work_status = 'ACTIVE'",
    );

    for (const staff of allStaffRows) {
      const [staffAvailCount] = await conn.execute(
        'SELECT COUNT(*) AS total FROM staff_availability WHERE staff_id = ?',
        [staff.id],
      );
      if (Number(staffAvailCount[0].total) === 0) {
        for (const dayOfWeek of [1, 2, 3, 4, 5, 6]) {
          await conn.execute(
            `INSERT INTO staff_availability (
               staff_id, day_of_week, start_time, end_time, availability_status, note
             )
             VALUES (?, ?, '07:00:00', '17:00:00', 'AVAILABLE', 'Ca làm việc tiêu chuẩn Thứ 2 - Thứ 7')`,
            [staff.id, dayOfWeek],
          );
        }
      }
    }

    const skills = [
      [
        'SK-HOURLY-CLEAN',
        'Dọn dẹp theo giờ',
        'Thực hiện vệ sinh định kỳ theo khung giờ.',
        'SVC-HOURLY-CLEAN',
      ],
      [
        'SK-DEEP-CLEAN',
        'Tổng vệ sinh chuyên sâu',
        'Xử lý căn hộ, nhà phố và không gian cần làm sạch toàn diện.',
        'SVC-DEEP-CLEAN',
      ],
      [
        'SK-SOFA-CLEAN',
        'Giặt sofa tại nhà',
        'Vệ sinh và khử khuẩn sofa bằng máy phun hút.',
        'SVC-SOFA-CLEAN',
      ],
      ['SK-AC-WASH', 'Vệ sinh máy lạnh', 'Vệ sinh dàn lạnh, dàn nóng và lưới lọc.', 'SVC-AC-WASH'],
    ];
    for (const [code, name, description, serviceCode] of skills) {
      await conn.execute(
        `INSERT INTO staff_skills (code, name, description, service_code, is_active)
         VALUES (?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), service_code = VALUES(service_code), is_active = 1`,
        [code, name, description, serviceCode],
      );
      const [skillRows] = await conn.execute('SELECT id FROM staff_skills WHERE code = ?', [code]);
      for (const staff of allStaffRows) {
        await conn.execute(
          `INSERT INTO staff_profile_skills (staff_id, skill_id, proficiency_level)
           VALUES (?, ?, 'EXPERT')
           ON DUPLICATE KEY UPDATE proficiency_level = VALUES(proficiency_level)`,
          [staff.id, skillRows[0].id],
        );
      }
    }

    const schedules = [
      [
        1,
        'SVO-202612-1001',
        utcDate(-20, 2),
        utcDate(-20, 6),
        'COMPLETED',
        'Căn hộ The Peak, Quận 7',
      ],
      [
        2,
        'SVO-202612-1002',
        utcDate(-12, 7),
        utcDate(-12, 8, 30),
        'COMPLETED',
        '42 Trần Quốc Thảo, Quận 3',
      ],
      [
        4,
        'SVO-202612-1004',
        utcDate(4, 1),
        utcDate(4, 2),
        'ASSIGNED',
        '9 Nguyễn Đình Chiểu, Quận 1',
      ],
    ];
    for (const [orderId, orderCode, startAt, endAt, status, address] of schedules) {
      await conn.execute(
        `INSERT INTO staff_schedules (
          staff_id, service_order_id, service_order_code, scheduled_start_at,
          scheduled_end_at, schedule_status, customer_address_summary
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE schedule_status = VALUES(schedule_status), scheduled_start_at = VALUES(scheduled_start_at), scheduled_end_at = VALUES(scheduled_end_at)`,
        [staffId, orderId, orderCode, startAt, endAt, status, address],
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}
