const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please provide a title'],
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  type: {
    type: String,
    enum: ['link', 'file', 'document', 'video'],
    required: true
  },
  url: {
    type: String,
    required: [true, 'Please provide a URL or file path']
  },
  fileName: {
    type: String,
    default: ''
  },
  fileSize: {
    type: Number,
    default: 0
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  sharedWith: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    role: {
      type: String,
      enum: ['faculty', 'student', 'senior', 'all']
    }
  }],
  courseCode: {
    type: String,
    default: ''
  },
  tags: [{
    type: String
  }],
  category: {
    type: String,
    enum: ['course-material', 'assignment', 'reference', 'tutorial', 'other'],
    default: 'other'
  },
  downloadCount: {
    type: Number,
    default: 0
  },
  isPublic: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Index for search
resourceSchema.index({ title: 'text', description: 'text', tags: 'text' });
resourceSchema.index({ courseCode: 1 });
resourceSchema.index({ uploadedBy: 1 });
resourceSchema.index({ category: 1 });

module.exports = mongoose.models.Resource || mongoose.model('Resource', resourceSchema);

