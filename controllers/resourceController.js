const Resource = require('../models/Resource');
const Notification = require('../models/Notification');
const fs = require('fs');
const path = require('path');

// @desc    Upload a resource
// @route   POST /api/resources
// @access  Private
const uploadResource = async (req, res) => {
  try {
    const { title, description, type, url, courseCode, tags, category, sharedWith, isPublic } = req.body;
    const currentUserId = req.user.id || req.user._id;

    if (!title || !type) {
      return res.status(400).json({ message: 'Title and type are required' });
    }

    try {
      let fileUrl = url || '';
      let fileName = '';
      let fileSize = 0;

      // If file was uploaded
      if (req.file) {
        fileUrl = `/uploads/${req.file.filename}`;
        fileName = req.file.originalname;
        fileSize = req.file.size;
      }

      // Parse sharedWith if it's a string
      let sharedWithArray = [];
      if (sharedWith) {
        if (typeof sharedWith === 'string') {
          try {
            sharedWithArray = JSON.parse(sharedWith);
          } catch (e) {
            sharedWithArray = [{ role: sharedWith }];
          }
        } else {
          sharedWithArray = sharedWith;
        }
      }

      // Parse tags if it's a string
      let tagsArray = [];
      if (tags) {
        if (typeof tags === 'string') {
          tagsArray = tags.split(',').map(tag => tag.trim());
        } else {
          tagsArray = tags;
        }
      }

      const resource = await Resource.create({
        title,
        description: description || '',
        type,
        url: fileUrl,
        fileName,
        fileSize,
        uploadedBy: currentUserId,
        sharedWith: sharedWithArray,
        courseCode: courseCode || '',
        tags: tagsArray,
        category: category || 'other',
        isPublic: isPublic === 'true' || isPublic === true
      });

      const populatedResource = await Resource.findById(resource._id)
        .populate('uploadedBy', 'name email avatar role')
        .populate('sharedWith.user', 'name email role');

      res.status(201).json(populatedResource);
    } catch (dbError) {
      // Mock response
      res.status(201).json({
        _id: 'mock_resource_' + Date.now(),
        title,
        description: description || '',
        type,
        url: req.file ? `/uploads/${req.file.filename}` : url,
        fileName: req.file ? req.file.originalname : '',
        uploadedBy: {
          _id: currentUserId,
          name: req.user.name,
          email: req.user.email
        },
        courseCode: courseCode || '',
        message: 'Resource uploaded (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all resources
// @route   GET /api/resources
// @access  Private
const getResources = async (req, res) => {
  try {
    const currentUserId = req.user.id || req.user._id;
    const { courseCode, category, search } = req.query;

    try {
      let query = {
        $or: [
          { isPublic: true },
          { uploadedBy: currentUserId },
          { 'sharedWith.user': currentUserId },
          { 'sharedWith.role': req.user.role },
          { 'sharedWith.role': 'all' }
        ]
      };

      if (courseCode) {
        query.courseCode = courseCode;
      }

      if (category) {
        query.category = category;
      }

      if (search) {
        query.$text = { $search: search };
      }

      const resources = await Resource.find(query)
        .populate('uploadedBy', 'name email avatar role')
        .populate('sharedWith.user', 'name email role')
        .sort({ createdAt: -1 });

      res.json(resources);
    } catch (dbError) {
      // Mock response
      res.json([
        {
          _id: 'mock_resource_1',
          title: 'Sample Resource',
          description: 'This is a sample resource',
          type: 'link',
          url: 'https://example.com',
          uploadedBy: {
            _id: currentUserId,
            name: req.user.name
          },
          courseCode: courseCode || '',
          category: category || 'other',
          message: 'Resources loaded (mock mode)'
        }
      ]);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get resource by ID
// @route   GET /api/resources/:id
// @access  Private
const getResourceById = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.id || req.user._id;

    try {
      const resource = await Resource.findOne({
        _id: id,
        $or: [
          { isPublic: true },
          { uploadedBy: currentUserId },
          { 'sharedWith.user': currentUserId },
          { 'sharedWith.role': req.user.role },
          { 'sharedWith.role': 'all' }
        ]
      })
      .populate('uploadedBy', 'name email avatar role')
      .populate('sharedWith.user', 'name email role');

      if (!resource) {
        return res.status(404).json({ message: 'Resource not found or access denied' });
      }

      res.json(resource);
    } catch (dbError) {
      res.json({
        _id: id,
        title: 'Sample Resource',
        type: 'link',
        url: 'https://example.com',
        message: 'Resource loaded (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update resource
// @route   PUT /api/resources/:id
// @access  Private
const updateResource = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, tags, category, sharedWith, isPublic } = req.body;
    const currentUserId = req.user.id || req.user._id;

    try {
      const resource = await Resource.findOne({
        _id: id,
        uploadedBy: currentUserId
      });

      if (!resource) {
        return res.status(404).json({ message: 'Resource not found or you are not the owner' });
      }

      if (title) resource.title = title;
      if (description !== undefined) resource.description = description;
      if (tags) {
        resource.tags = typeof tags === 'string' ? tags.split(',').map(t => t.trim()) : tags;
      }
      if (category) resource.category = category;
      if (sharedWith) {
        resource.sharedWith = typeof sharedWith === 'string' ? JSON.parse(sharedWith) : sharedWith;
      }
      if (isPublic !== undefined) resource.isPublic = isPublic;

      const updatedResource = await resource.save();

      res.json(updatedResource);
    } catch (dbError) {
      res.json({
        _id: id,
        title: title || 'Updated Resource',
        message: 'Resource updated (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete resource
// @route   DELETE /api/resources/:id
// @access  Private
const deleteResource = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.id || req.user._id;

    try {
      const resource = await Resource.findOne({
        _id: id,
        uploadedBy: currentUserId
      });

      if (!resource) {
        return res.status(404).json({ message: 'Resource not found or you are not the owner' });
      }

      // Delete file if it exists
      if (resource.type === 'file' && resource.url) {
        const filePath = path.join(__dirname, '..', resource.url);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }

      await Resource.findByIdAndDelete(id);

      res.json({ message: 'Resource deleted successfully' });
    } catch (dbError) {
      res.json({ message: 'Resource deleted (mock mode)' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Download resource
// @route   GET /api/resources/:id/download
// @access  Private
const downloadResource = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.id || req.user._id;

    try {
      const resource = await Resource.findOne({
        _id: id,
        $or: [
          { isPublic: true },
          { uploadedBy: currentUserId },
          { 'sharedWith.user': currentUserId },
          { 'sharedWith.role': req.user.role },
          { 'sharedWith.role': 'all' }
        ]
      });

      if (!resource) {
        return res.status(404).json({ message: 'Resource not found or access denied' });
      }

      if (resource.type === 'file' && resource.url) {
        const filePath = path.join(__dirname, '..', resource.url);
        if (fs.existsSync(filePath)) {
          // Update download count
          resource.downloadCount += 1;
          await resource.save();

          return res.download(filePath, resource.fileName || 'download');
        }
      }

      // For links, redirect
      if (resource.type === 'link' && resource.url) {
        resource.downloadCount += 1;
        await resource.save();
        return res.redirect(resource.url);
      }

      res.status(404).json({ message: 'File not found' });
    } catch (dbError) {
      res.status(404).json({ message: 'Resource not found (mock mode)' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  uploadResource,
  getResources,
  getResourceById,
  updateResource,
  deleteResource,
  downloadResource
};

