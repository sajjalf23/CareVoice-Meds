import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:speech_to_text/speech_to_text.dart' as stt;
import 'package:timezone/data/latest.dart' as tz;
import 'package:timezone/timezone.dart' as tz;

/// Strict WCAG AAA Color Tokens
class AppColors {
  static const Color background = Color(0xFFFFFFFF);
  static const Color textPrimary = Color(0xFF000000);
  static const Color confirmGreen = Color(0xFF15803D);
  static const Color snoozeAmber = Color(0xFFB45309);
  static const Color alertRed = Color(0xFFB91C1C);
  static const Color borderBlack = Color(0xFF000000);
  static const Color softSurface = Color(0xFFF3F4F6);
}

enum DoseStatus { upcoming, taken, missed, snoozed }

enum CaregiverAlertType {
  missedDose,
  refillNeeded,
  doctorAppointment,
  doseTaken,
}

class CaregiverNotification {
  final String id;
  final CaregiverAlertType type;
  final String title;
  final String message;
  final String? medicationId;
  final String createdAtIso;
  final bool read;
  final bool acknowledged;

  const CaregiverNotification({
    required this.id,
    required this.type,
    required this.title,
    required this.message,
    this.medicationId,
    required this.createdAtIso,
    this.read = false,
    this.acknowledged = false,
  });

  CaregiverNotification copyWith({bool? read, bool? acknowledged}) =>
      CaregiverNotification(
        id: id,
        type: type,
        title: title,
        message: message,
        medicationId: medicationId,
        createdAtIso: createdAtIso,
        read: read ?? this.read,
        acknowledged: acknowledged ?? this.acknowledged,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type.name,
        'title': title,
        'message': message,
        'medicationId': medicationId,
        'createdAtIso': createdAtIso,
        'read': read,
        'acknowledged': acknowledged,
      };

  factory CaregiverNotification.fromJson(Map<String, dynamic> json) =>
      CaregiverNotification(
        id: json['id'] as String,
        type: CaregiverAlertType.values.firstWhere(
          (e) => e.name == json['type'],
          orElse: () => CaregiverAlertType.missedDose,
        ),
        title: json['title'] as String,
        message: json['message'] as String,
        medicationId: json['medicationId'] as String?,
        createdAtIso: json['createdAtIso'] as String,
        read: (json['read'] as bool?) ?? false,
        acknowledged: (json['acknowledged'] as bool?) ?? false,
      );
}

class Medication {
  final String id;
  final String name;
  final String dosage;
  final int hour;
  final int minute;
  final int remainingPills;
  final String instructions;
  final DoseStatus status;
  final String? lastTakenIso;
  final String? snoozeUntilIso;

  const Medication({
    required this.id,
    required this.name,
    required this.dosage,
    required this.hour,
    required this.minute,
    required this.remainingPills,
    required this.instructions,
    this.status = DoseStatus.upcoming,
    this.lastTakenIso,
    this.snoozeUntilIso,
  });

  String get period {
    if (hour < 12) return 'Morning';
    if (hour < 17) return 'Afternoon';
    return 'Evening';
  }

  String get formattedTime {
    final dt = DateTime(2026, 1, 1, hour, minute);
    return DateFormat('hh:mm a').format(dt);
  }

  Medication copyWith({
    String? id,
    String? name,
    String? dosage,
    int? hour,
    int? minute,
    int? remainingPills,
    String? instructions,
    DoseStatus? status,
    String? lastTakenIso,
    bool clearLastTaken = false,
    String? snoozeUntilIso,
    bool clearSnooze = false,
  }) {
    return Medication(
      id: id ?? this.id,
      name: name ?? this.name,
      dosage: dosage ?? this.dosage,
      hour: hour ?? this.hour,
      minute: minute ?? this.minute,
      remainingPills: remainingPills ?? this.remainingPills,
      instructions: instructions ?? this.instructions,
      status: status ?? this.status,
      lastTakenIso: clearLastTaken ? null : (lastTakenIso ?? this.lastTakenIso),
      snoozeUntilIso: clearSnooze ? null : (snoozeUntilIso ?? this.snoozeUntilIso),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'dosage': dosage,
        'hour': hour,
        'minute': minute,
        'remainingPills': remainingPills,
        'instructions': instructions,
        'status': status.name,
        'lastTakenIso': lastTakenIso,
        'snoozeUntilIso': snoozeUntilIso,
      };

  factory Medication.fromJson(Map<String, dynamic> json) => Medication(
        id: json['id'] as String,
        name: json['name'] as String,
        dosage: json['dosage'] as String,
        hour: json['hour'] as int,
        minute: json['minute'] as int,
        remainingPills: json['remainingPills'] as int,
        instructions: json['instructions'] as String,
        status: DoseStatus.values.firstWhere(
          (e) => e.name == json['status'],
          orElse: () => DoseStatus.upcoming,
        ),
        lastTakenIso: json['lastTakenIso'] as String?,
        snoozeUntilIso: json['snoozeUntilIso'] as String?,
      );
}

class CaregiverSettings {
  final String caregiverName;
  final String caregiverPhone;
  final bool consentEnabled;
  final String doctorName;
  final String? doctorAppointmentIso;

  const CaregiverSettings({
    required this.caregiverName,
    required this.caregiverPhone,
    required this.consentEnabled,
    required this.doctorName,
    this.doctorAppointmentIso,
  });

  Map<String, dynamic> toJson() => {
        'caregiverName': caregiverName,
        'caregiverPhone': caregiverPhone,
        'consentEnabled': consentEnabled,
        'doctorName': doctorName,
        'doctorAppointmentIso': doctorAppointmentIso,
      };

  factory CaregiverSettings.fromJson(Map<String, dynamic> json) =>
      CaregiverSettings(
        caregiverName: (json['caregiverName'] as String?) ?? 'Sarah Jenkins',
        caregiverPhone: (json['caregiverPhone'] as String?) ?? '+15552345678',
        consentEnabled: (json['consentEnabled'] as bool?) ?? true,
        doctorName: (json['doctorName'] as String?) ?? 'Dr. Elena Rostova',
        doctorAppointmentIso: json['doctorAppointmentIso'] as String?,
      );
}

final FlutterLocalNotificationsPlugin flutterLocalNotificationsPlugin =
    FlutterLocalNotificationsPlugin();

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  tz.initializeTimeZones();

  const androidSettings = AndroidInitializationSettings('@mipmap/ic_launcher');
  const iosSettings = DarwinInitializationSettings(
    requestAlertPermission: true,
    requestBadgePermission: true,
    requestSoundPermission: true,
  );
  await flutterLocalNotificationsPlugin.initialize(
    const InitializationSettings(android: androidSettings, iOS: iosSettings),
  );

  runApp(const ElderlyMedicationReminderApp());
}

class ElderlyMedicationReminderApp extends StatelessWidget {
  const ElderlyMedicationReminderApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'CareVoice Meds',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.light,
        scaffoldBackgroundColor: AppColors.background,
        colorScheme: const ColorScheme.light(
          surface: AppColors.background,
          onSurface: AppColors.textPrimary,
          primary: AppColors.confirmGreen,
          onPrimary: Colors.white,
          secondary: AppColors.snoozeAmber,
          error: AppColors.alertRed,
        ),
        textTheme: const TextTheme(
          displaySmall: TextStyle(
            fontSize: 34,
            fontWeight: FontWeight.w800,
            color: AppColors.textPrimary,
            height: 1.2,
          ),
          headlineMedium: TextStyle(
            fontSize: 32,
            fontWeight: FontWeight.w800,
            color: AppColors.textPrimary,
            height: 1.25,
          ),
          titleLarge: TextStyle(
            fontSize: 26,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary,
            height: 1.3,
          ),
          bodyLarge: TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary,
            height: 1.4,
          ),
          bodyMedium: TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w500,
            color: AppColors.textPrimary,
            height: 1.4,
          ),
        ),
      ),
      home: const MedicationController(),
    );
  }
}

enum AppScreen {
  home,
  activeAlarm,
  confirmUndo,
  caregiverPortal,
}

class MedicationController extends StatefulWidget {
  const MedicationController({super.key});

  @override
  State<MedicationController> createState() => _MedicationControllerState();
}

class _MedicationControllerState extends State<MedicationController> {
  static const String _medsKey = 'elderly_meds_v2';
  static const String _caregiverKey = 'elderly_caregiver_v2';
  static const String _notifsKey = 'elderly_caregiver_notifs_v2';
  static const String _dateKey = 'elderly_last_date_v2';

  AppScreen _screen = AppScreen.home;
  List<Medication> _medications = [];
  List<CaregiverNotification> _notifications = [];
  CaregiverSettings _settings = CaregiverSettings(
    caregiverName: 'Sarah Jenkins (Daughter)',
    caregiverPhone: '+15552345678',
    consentEnabled: true,
    doctorName: 'Dr. Elena Rostova (Cardiology)',
    doctorAppointmentIso:
        DateTime.now().add(const Duration(hours: 18)).toIso8601String(),
  );

  Medication? _activeMedication;
  DateTime? _lastConfirmedAt;
  DateTime _now = DateTime.now();
  Timer? _clockTimer;
  String? _lastAutoTriggeredKey;

  @override
  void initState() {
    super.initState();
    _loadPersistedData();
    _clockTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      final current = DateTime.now();
      setState(() => _now = current);
      _checkScheduledAlarms(current);
    });
  }

  @override
  void dispose() {
    _clockTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadPersistedData() async {
    final prefs = await SharedPreferences.getInstance();
    final todayStr = DateFormat('yyyy-MM-dd').format(DateTime.now());
    final savedDate = prefs.getString(_dateKey);

    final rawMeds = prefs.getString(_medsKey);
    if (rawMeds == null) {
      _medications = _defaultMedications();
      await _saveMedications();
    } else {
      final List<dynamic> decoded = jsonDecode(rawMeds) as List<dynamic>;
      _medications = decoded
          .map((e) => Medication.fromJson(e as Map<String, dynamic>))
          .toList();
      if (savedDate != todayStr) {
        _medications = _medications
            .map((m) => m.copyWith(
                  status: DoseStatus.upcoming,
                  clearLastTaken: true,
                  clearSnooze: true,
                ))
            .toList();
        await _saveMedications();
      }
    }

    await prefs.setString(_dateKey, todayStr);

    final rawCaregiver = prefs.getString(_caregiverKey);
    if (rawCaregiver != null) {
      _settings = CaregiverSettings.fromJson(
        jsonDecode(rawCaregiver) as Map<String, dynamic>,
      );
    } else {
      await _saveSettings();
    }

    final rawNotifs = prefs.getString(_notifsKey);
    if (rawNotifs != null) {
      final List<dynamic> decoded = jsonDecode(rawNotifs) as List<dynamic>;
      _notifications = decoded
          .map((e) => CaregiverNotification.fromJson(e as Map<String, dynamic>))
          .toList();
    }

    _syncDerivedNotifications();
    await _saveNotifications();
    await _scheduleLocalNotifications();
    if (mounted) setState(() {});
  }

  List<Medication> _defaultMedications() {
    return const [
      Medication(
        id: 'med-lisinopril',
        name: 'Lisinopril',
        dosage: '10mg',
        hour: 8,
        minute: 0,
        remainingPills: 14,
        instructions: '1 White Pill - Take with water',
      ),
      Medication(
        id: 'med-metformin',
        name: 'Metformin',
        dosage: '500mg',
        hour: 13,
        minute: 0,
        remainingPills: 10,
        instructions: '1 Oval Pill - Take with lunch',
      ),
      Medication(
        id: 'med-atorvastatin',
        name: 'Atorvastatin',
        dosage: '20mg',
        hour: 20,
        minute: 0,
        remainingPills: 4,
        instructions: '1 Small White Pill - Take at bedtime',
      ),
    ];
  }

  void _syncDerivedNotifications() {
    var next = [..._notifications];
    for (final med in _medications) {
      final refillId = 'auto-refill-${med.id}';
      next.removeWhere((n) => n.id == refillId);
      if (med.remainingPills < 5) {
        next.insert(
          0,
          CaregiverNotification(
            id: refillId,
            type: CaregiverAlertType.refillNeeded,
            title: 'Refill Needed: ${med.name}',
            message:
                '${med.name} (${med.dosage}) has only ${med.remainingPills} pills left.',
            medicationId: med.id,
            createdAtIso: DateTime.now().toIso8601String(),
          ),
        );
      }
    }

    const apptId = 'auto-doctor-appt';
    next.removeWhere((n) => n.id == apptId);
    final appt = _settings.doctorAppointmentIso != null
        ? DateTime.tryParse(_settings.doctorAppointmentIso!)
        : null;
    if (appt != null &&
        appt.isAfter(_now) &&
        appt.difference(_now).inHours <= 24) {
      next.insert(
        0,
        CaregiverNotification(
          id: apptId,
          type: CaregiverAlertType.doctorAppointment,
          title: 'Doctor Appointment Within 24h',
          message:
              '${_settings.doctorName} on ${DateFormat('EEE, hh:mm a').format(appt)}',
          createdAtIso: DateTime.now().toIso8601String(),
        ),
      );
    }

    _notifications = next;
  }

  Future<void> _saveMedications() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _medsKey,
      jsonEncode(_medications.map((m) => m.toJson()).toList()),
    );
    await _scheduleLocalNotifications();
  }

  Future<void> _saveSettings() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_caregiverKey, jsonEncode(_settings.toJson()));
  }

  Future<void> _saveNotifications() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _notifsKey,
      jsonEncode(_notifications.map((n) => n.toJson()).toList()),
    );
  }

  Future<void> _scheduleLocalNotifications() async {
    await flutterLocalNotificationsPlugin.cancelAll();
    const androidDetails = AndroidNotificationDetails(
      'med_reminders_channel',
      'Medication Reminders',
      channelDescription: 'High-priority elderly medication reminders',
      importance: Importance.max,
      priority: Priority.max,
      fullScreenIntent: true,
    );
    const details = NotificationDetails(
      android: androidDetails,
      iOS: DarwinNotificationDetails(presentAlert: true, presentSound: true),
    );

    for (var i = 0; i < _medications.length; i++) {
      final med = _medications[i];
      if (med.status == DoseStatus.taken) continue;

      final nowTz = tz.TZDateTime.now(tz.local);
      var scheduled = tz.TZDateTime(
        tz.local,
        nowTz.year,
        nowTz.month,
        nowTz.day,
        med.hour,
        med.minute,
      );
      if (scheduled.isBefore(nowTz)) {
        scheduled = scheduled.add(const Duration(days: 1));
      }
      await flutterLocalNotificationsPlugin.zonedSchedule(
        i + 1,
        'Time for ${med.name} (${med.dosage})',
        med.instructions,
        scheduled,
        details,
        androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
        uiLocalNotificationDateInterpretation:
            UILocalNotificationDateInterpretation.absoluteTime,
        matchDateTimeComponents: DateTimeComponents.time,
      );
    }
  }

  void _checkScheduledAlarms(DateTime now) {
    if (_screen != AppScreen.home) return;
    final minuteKey = DateFormat('yyyy-MM-dd-HH-mm').format(now);
    for (final med in _medications) {
      if (med.status == DoseStatus.upcoming &&
          med.hour == now.hour &&
          med.minute == now.minute) {
        final triggerKey = '${med.id}-$minuteKey';
        if (_lastAutoTriggeredKey != triggerKey) {
          _lastAutoTriggeredKey = triggerKey;
          _triggerAlarm(med);
          return;
        }
      }
      if (med.status == DoseStatus.snoozed && med.snoozeUntilIso != null) {
        final snoozeAt = DateTime.tryParse(med.snoozeUntilIso!);
        if (snoozeAt != null && !now.isBefore(snoozeAt)) {
          _triggerAlarm(med);
          return;
        }
      }
    }
  }

  DateTime _effectiveDueTime(Medication med) {
    if (med.status == DoseStatus.snoozed && med.snoozeUntilIso != null) {
      final snoozeDt = DateTime.tryParse(med.snoozeUntilIso!);
      if (snoozeDt != null) return snoozeDt;
    }
    return DateTime(_now.year, _now.month, _now.day, med.hour, med.minute);
  }

  Medication? get _nextUpcomingMedication {
    if (_medications.isEmpty) return null;
    final pending = _medications
        .where(
          (m) => m.status == DoseStatus.upcoming || m.status == DoseStatus.snoozed,
        )
        .toList();

    if (pending.isNotEmpty) {
      pending.sort((a, b) => _effectiveDueTime(a).compareTo(_effectiveDueTime(b)));
      final threshold = _now.subtract(const Duration(minutes: 1));
      for (final med in pending) {
        if (!_effectiveDueTime(med).isBefore(threshold)) {
          return med;
        }
      }
      return pending.first;
    }

    final sorted = [..._medications]
      ..sort((a, b) => (a.hour * 60 + a.minute).compareTo(b.hour * 60 + b.minute));
    return sorted.first;
  }

  void _triggerAlarm(Medication med) {
    setState(() {
      _activeMedication = med;
      _screen = AppScreen.activeAlarm;
    });
  }

  Future<void> _confirmMedicationTaken() async {
    final med = _activeMedication;
    if (med == null) return;
    final now = DateTime.now();
    setState(() {
      _medications = _medications.map((m) {
        if (m.id != med.id) return m;
        return m.copyWith(
          status: DoseStatus.taken,
          remainingPills: (m.remainingPills - 1).clamp(0, 999),
          lastTakenIso: now.toIso8601String(),
          clearSnooze: true,
        );
      }).toList();
      _activeMedication = _medications.firstWhere((m) => m.id == med.id);
      _lastConfirmedAt = now;
      _notifications.insert(
        0,
        CaregiverNotification(
          id: 'taken-${med.id}-${now.millisecondsSinceEpoch}',
          type: CaregiverAlertType.doseTaken,
          title: 'Dose Taken: ${med.name}',
          message:
              '${med.name} (${med.dosage}) taken at ${DateFormat('hh:mm a').format(now)}.',
          medicationId: med.id,
          createdAtIso: now.toIso8601String(),
          acknowledged: true,
        ),
      );
      _syncDerivedNotifications();
      _screen = AppScreen.confirmUndo;
    });
    await _saveMedications();
    await _saveNotifications();
  }

  Future<void> _snoozeMedication() async {
    final med = _activeMedication;
    if (med == null) return;
    final snoozeTime = DateTime.now().add(const Duration(minutes: 10));
    setState(() {
      _medications = _medications.map((m) {
        if (m.id != med.id) return m;
        return m.copyWith(
          status: DoseStatus.snoozed,
          snoozeUntilIso: snoozeTime.toIso8601String(),
        );
      }).toList();
      _screen = AppScreen.home;
    });
    await _saveMedications();
  }

  Future<void> _undoLastConfirmation() async {
    final med = _activeMedication;
    if (med == null) {
      setState(() => _screen = AppScreen.home);
      return;
    }
    setState(() {
      _medications = _medications.map((m) {
        if (m.id != med.id) return m;
        return m.copyWith(
          status: DoseStatus.upcoming,
          remainingPills: m.remainingPills + 1,
          clearLastTaken: true,
        );
      }).toList();
      _syncDerivedNotifications();
      _screen = AppScreen.home;
    });
    await _saveMedications();
    await _saveNotifications();
  }

  Future<void> _autoEscalateMissedDose() async {
    final med = _activeMedication ?? _nextUpcomingMedication;
    if (med == null) {
      setState(() => _screen = AppScreen.home);
      return;
    }

    final body =
        '${med.name} (${med.dosage}) scheduled for ${med.formattedTime} went unanswered for 5 minutes and was marked MISSED.';

    setState(() {
      _medications = _medications.map((m) {
        if (m.id != med.id) return m;
        return m.copyWith(status: DoseStatus.missed, clearSnooze: true);
      }).toList();
      if (_settings.consentEnabled) {
        _notifications.insert(
          0,
          CaregiverNotification(
            id: 'missed-${med.id}-${DateTime.now().millisecondsSinceEpoch}',
            type: CaregiverAlertType.missedDose,
            title: 'Missed Dose: ${med.name}',
            message: body,
            medicationId: med.id,
            createdAtIso: DateTime.now().toIso8601String(),
          ),
        );
      }
      _syncDerivedNotifications();
      _activeMedication = null;
      _screen = AppScreen.home;
    });
    await _saveMedications();
    await _saveNotifications();
  }

  @override
  Widget build(BuildContext context) {
    switch (_screen) {
      case AppScreen.home:
        return HomeScreen(
          now: _now,
          medications: _medications,
          nextMedication: _nextUpcomingMedication,
          settings: _settings,
          onOpenCaregiver: () =>
              setState(() => _screen = AppScreen.caregiverPortal),
        );
      case AppScreen.activeAlarm:
        return ActiveAlarmScreen(
          medication: _activeMedication!,
          onConfirm: _confirmMedicationTaken,
          onSnooze: _snoozeMedication,
          onAutoMissed: _autoEscalateMissedDose,
        );
      case AppScreen.confirmUndo:
        return ConfirmUndoScreen(
          medication: _activeMedication!,
          confirmedAt: _lastConfirmedAt ?? DateTime.now(),
          onUndo: _undoLastConfirmation,
          onDone: () => setState(() => _screen = AppScreen.home),
        );
      case AppScreen.caregiverPortal:
        return CaregiverPortalScreen(
          medications: _medications,
          settings: _settings,
          notifications: _notifications,
          onAcknowledge: (id) async {
            setState(() {
              _notifications = _notifications
                  .map((n) =>
                      n.id == id ? n.copyWith(read: true, acknowledged: true) : n)
                  .toList();
            });
            await _saveNotifications();
          },
          onQuickRefill: (medId) async {
            setState(() {
              _medications = _medications
                  .map((m) => m.id == medId
                      ? m.copyWith(remainingPills: m.remainingPills + 30)
                      : m)
                  .toList();
              _syncDerivedNotifications();
            });
            await _saveMedications();
            await _saveNotifications();
          },
          onSaveAll: (updatedMeds, updatedSettings) async {
            setState(() {
              _medications = updatedMeds;
              _settings = updatedSettings;
              _syncDerivedNotifications();
              _screen = AppScreen.home;
            });
            await _saveMedications();
            await _saveSettings();
            await _saveNotifications();
          },
          onExit: () => setState(() => _screen = AppScreen.home),
        );
    }
  }
}

/// Reusable 80dp+ High-Contrast Elderly Button
class GiantActionButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final Color backgroundColor;
  final Color foregroundColor;
  final VoidCallback onPressed;
  final double minHeight;

  const GiantActionButton({
    super.key,
    required this.label,
    required this.icon,
    required this.backgroundColor,
    this.foregroundColor = Colors.white,
    required this.onPressed,
    this.minHeight = 84,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: minHeight),
        child: ElevatedButton.icon(
          onPressed: () {
            HapticFeedback.heavyImpact();
            onPressed();
          },
          icon: Icon(icon, size: 34, color: foregroundColor),
          label: Text(
            label,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: foregroundColor,
            ),
          ),
          style: ElevatedButton.styleFrom(
            backgroundColor: backgroundColor,
            foregroundColor: foregroundColor,
            elevation: 0,
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: const BorderSide(color: AppColors.borderBlack, width: 3),
            ),
          ),
        ),
      ),
    );
  }
}

/// SCREEN 1 & 5: Pure Elderly Home Screen + Refill & Doctor Appointment Banners
class HomeScreen extends StatefulWidget {
  final DateTime now;
  final List<Medication> medications;
  final Medication? nextMedication;
  final CaregiverSettings settings;
  final VoidCallback onOpenCaregiver;

  const HomeScreen({
    super.key,
    required this.now,
    required this.medications,
    required this.nextMedication,
    required this.settings,
    required this.onOpenCaregiver,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  double _holdProgress = 0.0;
  Timer? _holdTimer;

  void _startLongPress() {
    _holdTimer?.cancel();
    setState(() => _holdProgress = 0.0);
    const tickMs = 50;
    const totalMs = 2000;
    var elapsed = 0;

    _holdTimer = Timer.periodic(const Duration(milliseconds: tickMs), (t) {
      elapsed += tickMs;
      final progress = (elapsed / totalMs).clamp(0.0, 1.0);
      if (!mounted) {
        t.cancel();
        return;
      }
      setState(() => _holdProgress = progress);
      if (progress >= 1.0) {
        t.cancel();
        HapticFeedback.heavyImpact();
        setState(() => _holdProgress = 0.0);
        widget.onOpenCaregiver();
      }
    });
  }

  void _cancelLongPress() {
    _holdTimer?.cancel();
    if (mounted) {
      setState(() => _holdProgress = 0.0);
    }
  }

  @override
  void dispose() {
    _holdTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final lowRefillMeds =
        widget.medications.where((m) => m.remainingPills < 5).toList();
    final appointment = widget.settings.doctorAppointmentIso != null
        ? DateTime.tryParse(widget.settings.doctorAppointmentIso!)
        : null;
    final appointmentSoon = appointment != null &&
        appointment.isAfter(widget.now) &&
        appointment.difference(widget.now).inHours <= 24;

    final sortedMeds = [...widget.medications]
      ..sort((a, b) => (a.hour * 60 + a.minute).compareTo(b.hour * 60 + b.minute));

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                DateFormat('hh:mm a').format(widget.now),
                style: Theme.of(context).textTheme.displaySmall?.copyWith(
                      fontSize: 42,
                      fontWeight: FontWeight.w900,
                    ),
              ),
              const SizedBox(height: 4),
              Text(
                DateFormat('EEEE, MMMM d').format(widget.now),
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 24),

              if (widget.nextMedication != null) ...[
                Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    color: AppColors.softSurface,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: AppColors.borderBlack, width: 4),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'NEXT MEDICATION',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          const Icon(
                            Icons.medication_rounded,
                            size: 56,
                            color: AppColors.textPrimary,
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  widget.nextMedication!.name,
                                  style: Theme.of(context)
                                      .textTheme
                                      .headlineMedium,
                                ),
                                Text(
                                  '${widget.nextMedication!.dosage} • ${widget.nextMedication!.formattedTime}',
                                  style: Theme.of(context).textTheme.titleLarge,
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Text(
                        widget.nextMedication!.instructions,
                        style: Theme.of(context).textTheme.bodyLarge,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
              ],

              Text(
                "Today's Schedule",
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const SizedBox(height: 16),
              ...sortedMeds.map((med) => Padding(
                    padding: const EdgeInsets.only(bottom: 24),
                    child: _MedicationScheduleTile(med: med),
                  )),

              if (lowRefillMeds.isNotEmpty) ...[
                _HighContrastBanner(
                  backgroundColor: AppColors.alertRed,
                  icon: Icons.warning_amber_rounded,
                  title: 'REFILL NEEDED SOON',
                  message: lowRefillMeds
                      .map((m) => '${m.name} (${m.remainingPills} pills left)')
                      .join('\n'),
                ),
                const SizedBox(height: 24),
              ],
              if (appointmentSoon) ...[
                _HighContrastBanner(
                  backgroundColor: AppColors.snoozeAmber,
                  icon: Icons.medical_services_rounded,
                  title: 'DOCTOR APPOINTMENT WITHIN 24H',
                  message:
                      '${widget.settings.doctorName}\n${DateFormat('EEE, hh:mm a').format(appointment)}',
                ),
                const SizedBox(height: 24),
              ],

              // 2-SECOND LONG PRESS CAREGIVER MODE BUTTON
              GestureDetector(
                onTapDown: (_) => _startLongPress(),
                onTapUp: (_) => _cancelLongPress(),
                onTapCancel: _cancelLongPress,
                child: Container(
                  constraints: const BoxConstraints(minHeight: 84),
                  decoration: BoxDecoration(
                    color: AppColors.background,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppColors.borderBlack, width: 3),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      if (_holdProgress > 0)
                        Positioned.fill(
                          child: FractionallySizedBox(
                            alignment: Alignment.centerLeft,
                            widthFactor: _holdProgress,
                            child: Container(color: AppColors.snoozeAmber),
                          ),
                        ),
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 20,
                          vertical: 20,
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.lock_clock_rounded,
                              size: 32,
                              color: _holdProgress > 0.45
                                  ? Colors.white
                                  : AppColors.textPrimary,
                            ),
                            const SizedBox(width: 12),
                            Flexible(
                              child: Text(
                                _holdProgress > 0
                                    ? 'KEEP HOLDING (${(2.0 * (1 - _holdProgress)).toStringAsFixed(1)}s)'
                                    : 'CAREGIVER MODE (HOLD 2s)',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w800,
                                  color: _holdProgress > 0.45
                                      ? Colors.white
                                      : AppColors.textPrimary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HighContrastBanner extends StatelessWidget {
  final Color backgroundColor;
  final IconData icon;
  final String title;
  final String message;

  const _HighContrastBanner({
    required this.backgroundColor,
    required this.icon,
    required this.title,
    required this.message,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderBlack, width: 3),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 40, color: Colors.white),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w900,
                    color: Colors.white,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  message,
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MedicationScheduleTile extends StatelessWidget {
  final Medication med;
  const _MedicationScheduleTile({required this.med});

  @override
  Widget build(BuildContext context) {
    final IconData statusIcon;
    final Color statusColor;
    final String statusLabel;

    switch (med.status) {
      case DoseStatus.taken:
        statusIcon = Icons.check_circle_rounded;
        statusColor = AppColors.confirmGreen;
        statusLabel = 'TAKEN';
      case DoseStatus.missed:
        statusIcon = Icons.cancel_rounded;
        statusColor = AppColors.alertRed;
        statusLabel = 'MISSED';
      case DoseStatus.snoozed:
        statusIcon = Icons.snooze_rounded;
        statusColor = AppColors.snoozeAmber;
        statusLabel = 'SNOOZED';
      case DoseStatus.upcoming:
        statusIcon = Icons.schedule_rounded;
        statusColor = AppColors.textPrimary;
        statusLabel = 'UPCOMING';
    }

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.background,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderBlack, width: 3),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${med.period.toUpperCase()} • ${med.formattedTime}',
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            '${med.name} (${med.dosage})',
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 6),
          Text(
            med.instructions,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Icon(statusIcon, size: 32, color: statusColor),
              const SizedBox(width: 10),
              Text(
                statusLabel,
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w900,
                  color: statusColor,
                ),
              ),
              const Spacer(),
              Text(
                '${med.remainingPills} pills left',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// SCREEN 2: Active Alarm Screen (Auto-Ringing + TTS + STT + Auto-Escalation Timer)
class ActiveAlarmScreen extends StatefulWidget {
  final Medication medication;
  final Future<void> Function() onConfirm;
  final Future<void> Function() onSnooze;
  final Future<void> Function() onAutoMissed;

  const ActiveAlarmScreen({
    super.key,
    required this.medication,
    required this.onConfirm,
    required this.onSnooze,
    required this.onAutoMissed,
  });

  @override
  State<ActiveAlarmScreen> createState() => _ActiveAlarmScreenState();
}

class _ActiveAlarmScreenState extends State<ActiveAlarmScreen> {
  final FlutterTts _tts = FlutterTts();
  final stt.SpeechToText _speech = stt.SpeechToText();
  bool _isListening = false;
  bool _handled = false;
  String _heardWords = '';
  int _secondsToAutoMiss = 300;
  Timer? _autoMissTimer;
  Timer? _repeatAlarmTimer;

  String _formatCountdown(int seconds) {
    final mins = seconds ~/ 60;
    final secs = seconds % 60;
    return '$mins:${secs.toString().padLeft(2, '0')}';
  }

  @override
  void initState() {
    super.initState();
    _startAlarmVoiceFlow();
    _repeatAlarmTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted && !_handled) {
        _startAlarmVoiceFlow();
      }
    });
    _autoMissTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted || _handled) {
        t.cancel();
        return;
      }
      if (_secondsToAutoMiss <= 1) {
        t.cancel();
        _repeatAlarmTimer?.cancel();
        _handled = true;
        _speech.stop();
        _tts.stop();
        widget.onAutoMissed();
      } else {
        setState(() => _secondsToAutoMiss--);
      }
    });
  }

  Future<void> _startAlarmVoiceFlow() async {
    await _speech.stop();
    if (mounted) setState(() => _isListening = false);

    SystemSound.play(SystemSoundType.alert);
    await _tts.setLanguage('en-US');
    await _tts.setVolume(1.0);
    await _tts.setSpeechRate(0.42);
    await _tts.setPitch(1.05);
    await _tts.awaitSpeakCompletion(true);

    final prompt =
        'Attention! Hello, it is time to take your ${widget.medication.name}, ${widget.medication.dosage}.';
    await _tts.speak(prompt);

    if (!mounted || _handled) return;
    await Future.delayed(const Duration(milliseconds: 250));
    if (!mounted || _handled) return;
    await _startListening();
  }

  Future<void> _startListening() async {
    final available = await _speech.initialize(
      onStatus: (status) {
        if (mounted && (status == 'done' || status == 'notListening') && !_handled) {
          Future.delayed(const Duration(milliseconds: 300), () {
            if (mounted && !_handled) {
              _startListening();
            }
          });
        }
      },
    );
    if (!available || !mounted) return;

    setState(() => _isListening = true);
    await _speech.listen(
      listenFor: const Duration(seconds: 25),
      pauseFor: const Duration(seconds: 6),
      onResult: (result) async {
        final spoken = result.recognizedWords.toLowerCase().trim();
        if (mounted) {
          setState(() => _heardWords = result.recognizedWords);
        }
        if (!_handled && _matchesConfirmPhrase(spoken)) {
          _handled = true;
          _autoMissTimer?.cancel();
          _repeatAlarmTimer?.cancel();
          await _speech.stop();
          await _tts.setVolume(1.0);
          await _tts.speak('Thank you, dose recorded.');
          await widget.onConfirm();
        }
      },
    );
  }

  bool _matchesConfirmPhrase(String spoken) {
    const phrases = [
      'i have taken it',
      'have taken',
      'taken',
      'took',
      'take it',
      'done',
      'finished',
      'confirm',
      'got it',
      'yes',
      'yeah',
      'yep',
      'okay',
      'ok',
    ];
    return phrases.any((p) => spoken.contains(p));
  }

  @override
  void dispose() {
    _autoMissTimer?.cancel();
    _repeatAlarmTimer?.cancel();
    _speech.stop();
    _tts.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Column(
                children: [
                  const SizedBox(height: 12),
                  const Icon(
                    Icons.medication_liquid_rounded,
                    size: 100,
                    color: AppColors.textPrimary,
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'TIME FOR MEDICINE',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyLarge,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    widget.medication.name,
                    textAlign: TextAlign.center,
                    style: Theme.of(context)
                        .textTheme
                        .displaySmall
                        ?.copyWith(fontSize: 40),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    widget.medication.dosage,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  const SizedBox(height: 16),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: AppColors.softSurface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.borderBlack, width: 3),
                    ),
                    child: Text(
                      widget.medication.instructions,
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    _isListening
                        ? 'Listening... Say "Taken", "Done", or "Yes"'
                        : 'Tap below or speak when ready',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyLarge,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Time left to respond: ${_formatCountdown(_secondsToAutoMiss)}',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  if (_heardWords.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(
                      'Heard: "$_heardWords"',
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ],
              ),
              Column(
                children: [
                  GiantActionButton(
                    label: 'I HAVE TAKEN IT',
                    icon: Icons.check_circle_rounded,
                    backgroundColor: AppColors.confirmGreen,
                    minHeight: 100,
                    onPressed: () async {
                      if (_handled) return;
                      _handled = true;
                      _autoMissTimer?.cancel();
                      await _speech.stop();
                      await _tts.speak('Thank you, dose recorded.');
                      await widget.onConfirm();
                    },
                  ),
                  const SizedBox(height: 24),
                  GiantActionButton(
                    label: 'REMIND IN 10 MINS',
                    icon: Icons.snooze_rounded,
                    backgroundColor: AppColors.snoozeAmber,
                    minHeight: 84,
                    onPressed: () async {
                      _handled = true;
                      _autoMissTimer?.cancel();
                      await _speech.stop();
                      await _tts.stop();
                      await widget.onSnooze();
                    },
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// SCREEN 3: Confirmation & 10-Second Undo Screen
class ConfirmUndoScreen extends StatefulWidget {
  final Medication medication;
  final DateTime confirmedAt;
  final Future<void> Function() onUndo;
  final VoidCallback onDone;

  const ConfirmUndoScreen({
    super.key,
    required this.medication,
    required this.confirmedAt,
    required this.onUndo,
    required this.onDone,
  });

  @override
  State<ConfirmUndoScreen> createState() => _ConfirmUndoScreenState();
}

class _ConfirmUndoScreenState extends State<ConfirmUndoScreen> {
  int _secondsRemaining = 10;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (_secondsRemaining <= 1) {
        t.cancel();
        widget.onDone();
      } else {
        setState(() => _secondsRemaining--);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Column(
                children: [
                  const SizedBox(height: 32),
                  const Icon(
                    Icons.check_circle_rounded,
                    size: 140,
                    color: AppColors.confirmGreen,
                  ),
                  const SizedBox(height: 24),
                  Text(
                    'DOSE RECORDED',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.displaySmall,
                  ),
                  const SizedBox(height: 16),
                  Text(
                    '${widget.medication.name} (${widget.medication.dosage})',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Logged at ${DateFormat('hh:mm:ss a').format(widget.confirmedAt)}',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyLarge,
                  ),
                ],
              ),
              Column(
                children: [
                  GiantActionButton(
                    label: 'UNDO (Mistake) — ${_secondsRemaining}s',
                    icon: Icons.undo_rounded,
                    backgroundColor: AppColors.alertRed,
                    onPressed: () {
                      _timer?.cancel();
                      widget.onUndo();
                    },
                  ),
                  const SizedBox(height: 24),
                  GiantActionButton(
                    label: 'BACK TO SCHEDULE',
                    icon: Icons.home_rounded,
                    backgroundColor: AppColors.confirmGreen,
                    onPressed: () {
                      _timer?.cancel();
                      widget.onDone();
                    },
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// SCREEN 6: Caregiver Portal (Dashboard Alerts Tab + Setup Tab)
class CaregiverPortalScreen extends StatefulWidget {
  final List<Medication> medications;
  final CaregiverSettings settings;
  final List<CaregiverNotification> notifications;
  final Future<void> Function(String id) onAcknowledge;
  final Future<void> Function(String medId) onQuickRefill;
  final Future<void> Function(List<Medication>, CaregiverSettings) onSaveAll;
  final VoidCallback onExit;

  const CaregiverPortalScreen({
    super.key,
    required this.medications,
    required this.settings,
    required this.notifications,
    required this.onAcknowledge,
    required this.onQuickRefill,
    required this.onSaveAll,
    required this.onExit,
  });

  @override
  State<CaregiverPortalScreen> createState() => _CaregiverPortalScreenState();
}

class _CaregiverPortalScreenState extends State<CaregiverPortalScreen> {
  int _tabIndex = 0;

  @override
  Widget build(BuildContext context) {
    final unread = widget.notifications.where((n) => !n.read).length;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 12),
              child: Column(
                children: [
                  GiantActionButton(
                    label: 'BACK TO ELDERLY VIEW',
                    icon: Icons.arrow_back_rounded,
                    backgroundColor: AppColors.background,
                    foregroundColor: AppColors.textPrimary,
                    onPressed: widget.onExit,
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: GiantActionButton(
                          label: 'ALERTS ($unread)',
                          icon: Icons.notifications_rounded,
                          backgroundColor: _tabIndex == 0
                              ? AppColors.confirmGreen
                              : AppColors.softSurface,
                          foregroundColor: _tabIndex == 0
                              ? Colors.white
                              : AppColors.textPrimary,
                          onPressed: () => setState(() => _tabIndex = 0),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: GiantActionButton(
                          label: 'SETUP',
                          icon: Icons.settings_rounded,
                          backgroundColor: _tabIndex == 1
                              ? AppColors.snoozeAmber
                              : AppColors.softSurface,
                          foregroundColor: _tabIndex == 1
                              ? Colors.white
                              : AppColors.textPrimary,
                          onPressed: () => setState(() => _tabIndex = 1),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            Expanded(
              child: _tabIndex == 0
                  ? _CaregiverDashboardTab(
                      medications: widget.medications,
                      notifications: widget.notifications,
                      onAcknowledge: widget.onAcknowledge,
                      onQuickRefill: widget.onQuickRefill,
                    )
                  : _CaregiverSetupTab(
                      medications: widget.medications,
                      settings: widget.settings,
                      onSaveAll: widget.onSaveAll,
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CaregiverDashboardTab extends StatelessWidget {
  final List<Medication> medications;
  final List<CaregiverNotification> notifications;
  final Future<void> Function(String id) onAcknowledge;
  final Future<void> Function(String medId) onQuickRefill;

  const _CaregiverDashboardTab({
    required this.medications,
    required this.notifications,
    required this.onAcknowledge,
    required this.onQuickRefill,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        Text(
          'Caregiver Alerts',
          style: Theme.of(context).textTheme.displaySmall,
        ),
        const SizedBox(height: 16),
        if (notifications.isEmpty)
          Text(
            'No alerts right now.',
            style: Theme.of(context).textTheme.bodyLarge,
          )
        else
          ...notifications.map((n) {
            final Color borderColor = switch (n.type) {
              CaregiverAlertType.missedDose => AppColors.alertRed,
              CaregiverAlertType.refillNeeded => AppColors.snoozeAmber,
              CaregiverAlertType.doctorAppointment => AppColors.borderBlack,
              CaregiverAlertType.doseTaken => AppColors.confirmGreen,
            };
            return Padding(
              padding: const EdgeInsets.only(bottom: 20),
              child: Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: AppColors.softSurface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: borderColor, width: 3),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      n.title,
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      n.message,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    if (n.type == CaregiverAlertType.refillNeeded &&
                        n.medicationId != null) ...[
                      const SizedBox(height: 16),
                      GiantActionButton(
                        label: 'MARK REFILLED (+30)',
                        icon: Icons.add_box_rounded,
                        backgroundColor: AppColors.confirmGreen,
                        onPressed: () => onQuickRefill(n.medicationId!),
                      ),
                    ],
                    if (!n.acknowledged) ...[
                      const SizedBox(height: 16),
                      GiantActionButton(
                        label: 'ACKNOWLEDGE',
                        icon: Icons.check_rounded,
                        backgroundColor: AppColors.borderBlack,
                        onPressed: () => onAcknowledge(n.id),
                      ),
                    ],
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }
}

class _CaregiverSetupTab extends StatefulWidget {
  final List<Medication> medications;
  final CaregiverSettings settings;
  final Future<void> Function(List<Medication>, CaregiverSettings) onSaveAll;

  const _CaregiverSetupTab({
    required this.medications,
    required this.settings,
    required this.onSaveAll,
  });

  @override
  State<_CaregiverSetupTab> createState() => _CaregiverSetupTabState();
}

class _CaregiverSetupTabState extends State<_CaregiverSetupTab> {
  late List<Medication> _meds;
  late TextEditingController _caregiverNameCtrl;
  late TextEditingController _caregiverPhoneCtrl;
  late TextEditingController _doctorNameCtrl;
  late bool _consentEnabled;
  DateTime? _appointmentDate;

  final _medNameCtrl = TextEditingController();
  final _medDosageCtrl = TextEditingController();
  final _medPillsCtrl = TextEditingController(text: '30');
  final _medInstructionsCtrl = TextEditingController();
  TimeOfDay _selectedTime = const TimeOfDay(hour: 9, minute: 0);

  String? _editingId;
  final _editNameCtrl = TextEditingController();
  final _editDosageCtrl = TextEditingController();
  final _editPillsCtrl = TextEditingController();
  final _editInstructionsCtrl = TextEditingController();
  TimeOfDay _editTime = const TimeOfDay(hour: 9, minute: 0);

  @override
  void initState() {
    super.initState();
    _meds = [...widget.medications];
    _caregiverNameCtrl =
        TextEditingController(text: widget.settings.caregiverName);
    _caregiverPhoneCtrl =
        TextEditingController(text: widget.settings.caregiverPhone);
    _doctorNameCtrl = TextEditingController(text: widget.settings.doctorName);
    _consentEnabled = widget.settings.consentEnabled;
    _appointmentDate = widget.settings.doctorAppointmentIso != null
        ? DateTime.tryParse(widget.settings.doctorAppointmentIso!)
        : null;
  }

  @override
  void dispose() {
    _caregiverNameCtrl.dispose();
    _caregiverPhoneCtrl.dispose();
    _doctorNameCtrl.dispose();
    _medNameCtrl.dispose();
    _medDosageCtrl.dispose();
    _medPillsCtrl.dispose();
    _medInstructionsCtrl.dispose();
    _editNameCtrl.dispose();
    _editDosageCtrl.dispose();
    _editPillsCtrl.dispose();
    _editInstructionsCtrl.dispose();
    super.dispose();
  }

  void _addMedication() {
    final name = _medNameCtrl.text.trim();
    final dosage = _medDosageCtrl.text.trim();
    if (name.isEmpty || dosage.isEmpty) return;

    final pills = int.tryParse(_medPillsCtrl.text.trim()) ?? 30;
    final instructions = _medInstructionsCtrl.text.trim().isEmpty
        ? '1 Pill - Take with water'
        : _medInstructionsCtrl.text.trim();

    setState(() {
      _meds.add(
        Medication(
          id: 'med-${DateTime.now().millisecondsSinceEpoch}',
          name: name,
          dosage: dosage,
          hour: _selectedTime.hour,
          minute: _selectedTime.minute,
          remainingPills: pills,
          instructions: instructions,
        ),
      );
      _medNameCtrl.clear();
      _medDosageCtrl.clear();
      _medPillsCtrl.text = '30';
      _medInstructionsCtrl.clear();
    });
  }

  void _startEdit(Medication med) {
    setState(() {
      _editingId = med.id;
      _editNameCtrl.text = med.name;
      _editDosageCtrl.text = med.dosage;
      _editPillsCtrl.text = '${med.remainingPills}';
      _editInstructionsCtrl.text = med.instructions;
      _editTime = TimeOfDay(hour: med.hour, minute: med.minute);
    });
  }

  void _saveEdit(String id) {
    final name = _editNameCtrl.text.trim();
    final dosage = _editDosageCtrl.text.trim();
    if (name.isEmpty || dosage.isEmpty) return;
    final pills = int.tryParse(_editPillsCtrl.text.trim()) ?? 0;
    final instructions = _editInstructionsCtrl.text.trim().isEmpty
        ? '1 Pill - Take with water'
        : _editInstructionsCtrl.text.trim();

    setState(() {
      _meds = _meds.map((m) {
        if (m.id != id) return m;
        final timeChanged =
            _editTime.hour != m.hour || _editTime.minute != m.minute;
        return m.copyWith(
          name: name,
          dosage: dosage,
          hour: _editTime.hour,
          minute: _editTime.minute,
          remainingPills: pills.clamp(0, 999),
          instructions: instructions,
          status: timeChanged ? DoseStatus.upcoming : m.status,
          clearSnooze: timeChanged,
        );
      }).toList();
      _editingId = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Caregiver Contact',
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 16),
          _LargeTextField(
            label: 'Caregiver Name',
            controller: _caregiverNameCtrl,
          ),
          const SizedBox(height: 20),
          _LargeTextField(
            label: 'Caregiver Phone Number',
            controller: _caregiverPhoneCtrl,
            keyboardType: TextInputType.phone,
          ),
          const SizedBox(height: 24),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.borderBlack, width: 3),
            ),
            child: SwitchListTile(
              value: _consentEnabled,
              onChanged: (val) => setState(() => _consentEnabled = val),
              activeColor: AppColors.confirmGreen,
              title: const Text(
                'Elderly User Consent: Notify Caregiver on Missed Dose',
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary,
                ),
              ),
            ),
          ),
          const SizedBox(height: 24),
          _LargeTextField(
            label: 'Doctor Name & Clinic',
            controller: _doctorNameCtrl,
          ),
          const SizedBox(height: 32),
          Text(
            'Add New Medication',
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 16),
          _LargeTextField(label: 'Medicine Name', controller: _medNameCtrl),
          const SizedBox(height: 16),
          _LargeTextField(
            label: 'Dosage (e.g. 10mg)',
            controller: _medDosageCtrl,
          ),
          const SizedBox(height: 16),
          _LargeTextField(
            label: 'Remaining Pill Count',
            controller: _medPillsCtrl,
            keyboardType: TextInputType.number,
          ),
          const SizedBox(height: 16),
          _LargeTextField(
            label: 'Instructions',
            controller: _medInstructionsCtrl,
          ),
          const SizedBox(height: 24),
          GiantActionButton(
            label: 'TIME: ${_selectedTime.format(context)}',
            icon: Icons.access_time_rounded,
            backgroundColor: AppColors.snoozeAmber,
            onPressed: () async {
              final picked = await showTimePicker(
                context: context,
                initialTime: _selectedTime,
              );
              if (picked != null) {
                setState(() => _selectedTime = picked);
              }
            },
          ),
          const SizedBox(height: 24),
          GiantActionButton(
            label: 'ADD MEDICATION',
            icon: Icons.add_circle_rounded,
            backgroundColor: AppColors.confirmGreen,
            onPressed: _addMedication,
          ),
          const SizedBox(height: 32),
          Text(
            'Current Medications',
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 16),
          ..._meds.map((m) {
            final isEditing = _editingId == m.id;
            return Padding(
              padding: const EdgeInsets.only(bottom: 24),
              child: Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.borderBlack, width: 3),
                ),
                child: isEditing
                    ? Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            'Editing ${m.name}',
                            style: Theme.of(context).textTheme.titleLarge,
                          ),
                          const SizedBox(height: 16),
                          _LargeTextField(
                            label: 'Medicine Name',
                            controller: _editNameCtrl,
                          ),
                          const SizedBox(height: 16),
                          _LargeTextField(
                            label: 'Dosage',
                            controller: _editDosageCtrl,
                          ),
                          const SizedBox(height: 16),
                          _LargeTextField(
                            label: 'Remaining Pill Count',
                            controller: _editPillsCtrl,
                            keyboardType: TextInputType.number,
                          ),
                          const SizedBox(height: 16),
                          _LargeTextField(
                            label: 'Instructions',
                            controller: _editInstructionsCtrl,
                          ),
                          const SizedBox(height: 24),
                          GiantActionButton(
                            label: 'TIME: ${_editTime.format(context)}',
                            icon: Icons.access_time_rounded,
                            backgroundColor: AppColors.snoozeAmber,
                            onPressed: () async {
                              final picked = await showTimePicker(
                                context: context,
                                initialTime: _editTime,
                              );
                              if (picked != null) {
                                setState(() => _editTime = picked);
                              }
                            },
                          ),
                          const SizedBox(height: 24),
                          GiantActionButton(
                            label: 'SAVE CHANGES',
                            icon: Icons.save_rounded,
                            backgroundColor: AppColors.confirmGreen,
                            onPressed: () => _saveEdit(m.id),
                          ),
                          const SizedBox(height: 24),
                          GiantActionButton(
                            label: 'CANCEL EDIT',
                            icon: Icons.close_rounded,
                            backgroundColor: AppColors.background,
                            foregroundColor: AppColors.textPrimary,
                            onPressed: () => setState(() => _editingId = null),
                          ),
                        ],
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            '${m.name} (${m.dosage}) • ${m.formattedTime}',
                            style: Theme.of(context).textTheme.titleLarge,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            '${m.remainingPills} pills left • ${m.instructions}',
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 16),
                          GiantActionButton(
                            label: 'EDIT ${m.name.toUpperCase()}',
                            icon: Icons.edit_rounded,
                            backgroundColor: AppColors.snoozeAmber,
                            onPressed: () => _startEdit(m),
                          ),
                          const SizedBox(height: 24),
                          GiantActionButton(
                            label: 'DELETE ${m.name.toUpperCase()}',
                            icon: Icons.delete_forever_rounded,
                            backgroundColor: AppColors.alertRed,
                            onPressed: () {
                              setState(() {
                                _meds.removeWhere((item) => item.id == m.id);
                              });
                            },
                          ),
                        ],
                      ),
              ),
            );
          }),
          GiantActionButton(
            label: 'SAVE & RETURN HOME',
            icon: Icons.save_rounded,
            backgroundColor: AppColors.confirmGreen,
            onPressed: () {
              final updated = CaregiverSettings(
                caregiverName: _caregiverNameCtrl.text.trim(),
                caregiverPhone: _caregiverPhoneCtrl.text.trim(),
                consentEnabled: _consentEnabled,
                doctorName: _doctorNameCtrl.text.trim(),
                doctorAppointmentIso: _appointmentDate?.toIso8601String(),
              );
              widget.onSaveAll(_meds, updated);
            },
          ),
        ],
      ),
    );
  }
}

class _LargeTextField extends StatelessWidget {
  final String label;
  final TextEditingController controller;
  final TextInputType keyboardType;

  const _LargeTextField({
    required this.label,
    required this.controller,
    this.keyboardType = TextInputType.text,
  });

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      keyboardType: keyboardType,
      style: const TextStyle(
        fontSize: 22,
        fontWeight: FontWeight.w700,
        color: AppColors.textPrimary,
      ),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(
          fontSize: 22,
          fontWeight: FontWeight.w700,
          color: AppColors.textPrimary,
        ),
        contentPadding: const EdgeInsets.all(20),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.borderBlack, width: 3),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.confirmGreen, width: 4),
        ),
      ),
    );
  }
}
