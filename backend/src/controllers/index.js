
const User = require('./User.controller');
const Task = require('./Task.controller');
const Meeting = require('./Meeting.controller');
const Agreement = require('./Agreement.controller');
const Activity = require('./Activity.controller');
const CalendarEvent = require('./CalendarEvent.controller');
const CommunicationTemplate = require('./CommunicationTemplate.controller');
const CommunicationMessage = require('./CommunicationMessage.controller');
const Goal = require('./Goal.controller');
const Habit = require('./Habit.controller');
const DiaryEntry = require('./DiaryEntry.controller');
const ScriptureStudy = require('./ScriptureStudy.controller');
const LibraryItem = require('./LibraryItem.controller');
const Support = require('./Support.controller');
const Reports = require('./Reports.controller');
const OrganizationUnit = require('./OrganizationUnit.controller');
const PlatformAdmin = require('./PlatformAdmin.controller');

module.exports = {
  User, Task, Meeting, Agreement, Activity, CalendarEvent,
  CommunicationTemplate, CommunicationMessage,
  Goal, Habit, DiaryEntry, ScriptureStudy, LibraryItem,
  Support, Reports,
  OrganizationUnit, PlatformAdmin,
};
