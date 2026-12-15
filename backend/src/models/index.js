
const User = require('./User.model');
const Task = require('./Task.model');
const Meeting = require('./Meeting.model');
const Agreement = require('./Agreement.model');
const Activity = require('./Activity.model');
const CalendarEvent = require('./CalendarEvent.model');
const { Template: CommunicationTemplate, Message: CommunicationMessage } = require('./Communication.model');
const { Goal, Habit, DiaryEntry, ScriptureStudy, LibraryItem } = require('./Personal.model');
const { NotificationPreference, Notification, RefreshSession, Attendance } = require('./Supporting.model');
const OrganizationUnit = require('./OrganizationUnit.model');
const MeetingShare = require('./MeetingShare.model');
const Calling = require('./Calling.model');
const {
  CallingResponsibility,
  CallingActivity,
  CallingResource,
  MemberCalling,
  CallingContentHistory,
  CallingPermission,
  MemberActivityHistory,
} = require('./CallingModule.model');

module.exports = {
  User, Task, Meeting, Agreement, Activity, CalendarEvent,
  CommunicationTemplate, CommunicationMessage,
  Goal, Habit, DiaryEntry, ScriptureStudy, LibraryItem,
  NotificationPreference, Notification, RefreshSession, Attendance,
  OrganizationUnit, MeetingShare, Calling, CallingResponsibility, CallingActivity, MemberCalling,
  CallingResource, CallingContentHistory, CallingPermission, MemberActivityHistory,
};
